#!/usr/bin/env bash
# =============================================================================
# NuxiPro - environment launcher (interactive CLI)
#
#   ./NuxiPro_CLI.sh               menu: choose the mode with the keyboard
#   ./NuxiPro_CLI.sh --setup       install the missing system tools (scripts/)
#   ./NuxiPro_CLI.sh --local       local hot reload, no prompt
#   ./NuxiPro_CLI.sh --prod        production deployment, no prompt
#
# Auxiliary scripts live in scripts/ and are never run directly by the user:
# this file is the only entry point and forwards its arguments to them.
#
# The menu is keyboard only and is shown before anything runs: Ctrl+C, q or Esc
# quit without touching a container, a .env file or the database. Keys work on
# any layout (AZERTY included): arrows or j/k, 1/2/3 or l/p/s, then Enter.
# Without a usable terminal (TERM=dumb) it falls back to a numbered prompt.
# Production deployment lists its steps and waits for a final Enter to start.
#
# Local and production then pass the same read-only gate:
#   - Docker (running), Node.js, openssl: missing = exit, pointing at --setup
#   - curl only when Bun has to be downloaded
# The gate runs AFTER the menu, not before: "System setup" must be reachable
# exactly when a tool is missing.
#
# Local — local development, NO reverse proxy:
#   1. Install Bun if missing, then dependencies
#   2. Create/update every ignored .env file (backend, frontend, reverse proxy)
#   3. Start PostgreSQL (Docker), wait until it is ready, apply migrations
#   4. Open backend and frontend in the default terminal (hot reload)
#
# Production (--prod) — deployment behind Caddy:
#   1-2 as above
#   3. Apply migrations to the deployment database (the local PostgreSQL
#      container is started by local mode only)
#   4. Build the frontend and publish it to apps/caddy/site/
#   5. Start the Docker stack (backend + Caddy); no dev terminal is opened
#
# The two modes are mutually exclusive on purpose. Local mode talks to
# PostgreSQL on localhost; the stack talks to the deployment database. Running
# both at once means two backends, two frontends and two different sets of
# users — which is where the reverse-proxy confusion came from.
#
# Setup (--setup) — scripts/setup.sh, a separate file with its own traps:
#   1. Detects the distribution, its package manager and every tool, read-only
#   2. Prints what is missing, why NuxiPro needs it, and the exact plan
#   3. Waits for one confirmation, then requests sudo and installs
#   The prerequisite gate below is skipped in this mode: a missing tool is
#   exactly what this mode fixes. Every argument after --setup is forwarded,
#   so this file stays the only entry point (see scripts/setup.sh --help).
#
# Run once: chmod +x NuxiPro_CLI.sh
# =============================================================================

set -Eeuo pipefail

# --- Traps and shared state ---------------------------------------------------
# Cleanup runs on every exit path (including Ctrl+C): restore the terminal and
# stop the backend started in the fallback path.
BACKEND_PID=""
STTY_SAVED=""
STARTED=0

cleanup() {
  if [ -n "${STTY_SAVED:-}" ]; then
    stty "$STTY_SAVED" 2>/dev/null || true
  fi
  if [ -n "${BACKEND_PID:-}" ] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
}

# Line number only — the failing command itself can contain a password
# (set_env_val writes POSTGRES_PASSWORD and DATABASE_URL).
on_error() {
  # A subshell failure reports in the subshell and again in the parent
  # (set -E): report once, the script is about to exit anyway.
  if [ "${ERR_REPORTED:-0}" -eq 0 ]; then
    ERR_REPORTED=1
    echo "ERROR: command failed at line $1" >&2
  fi
}

# Used by Ctrl+C before anything ran, and by q/Esc in the menu.
quit_without_action() {
  echo
  echo "Nothing was done."
  echo "Choose 'Local development' to test the tool, 'Production deployment' to deploy the project,"
  echo "or 'System setup' to install the missing system tools."
  exit "${1:-130}"
}

on_interrupt() {
  echo
  if [ "${STARTED:-0}" -eq 0 ]; then
    quit_without_action 130
  fi
  if [ "${STACK:-0}" -eq 1 ]; then
    echo "Interrupted during the deployment — check: docker compose ps -a"
  else
    echo "Interrupted."
  fi
  exit 130
}

trap cleanup EXIT
trap on_interrupt INT TERM
trap 'on_error "$LINENO"' ERR

# Abort with a clear message instead of letting `cp` fail halfway.
require_file() {
  if [ ! -f "$1" ]; then
    echo "ERROR: $2 not found: $1"
    exit 1
  fi
}

# --- Mode ---------------------------------------------------------------------
# -1: not chosen yet (interactive menu), 0: local, 1: production stack,
# 2: system setup (scripts/setup.sh, chosen in the menu or with --setup).
# NUXIPRO_MODE preselects an entry; it is set only by the sg re-exec in the gate.
MODE_CHOICE="${NUXIPRO_MODE:--1}"
STACK=0
TOTAL=4
MODE_FLAG=""
# --setup forwards every argument to scripts/setup.sh, so the whole list is
# scanned first: any order works (--setup --dry-run and --dry-run --setup are
# both passed through), while --local/--prod still conflict with it.
SETUP_FLAG=0
for arg in "$@"; do
  if [ "$arg" = "--setup" ]; then
    SETUP_FLAG=1
  fi
done
for arg in "$@"; do
  case "$arg" in
    --setup)
      ;;
    --prod|--local)
      if [ -n "$MODE_FLAG" ] && [ "$MODE_FLAG" != "$arg" ]; then
        echo "ERROR: --local and --prod cannot be combined."
        exit 1
      fi
      MODE_FLAG="$arg"
      ;;
    -h|--help)
      # With --setup the help belongs to scripts/setup.sh: stay quiet here
      # and let the forwarded arguments print it.
      if [ "$SETUP_FLAG" -eq 0 ]; then
        echo "Usage: $0 [--setup] [--local|--prod]"
        echo "  (no option)  menu: choose the mode with the keyboard"
        echo "  --setup      install the missing system tools (plan, then sudo)"
        echo "               forward its own flags: --setup --help / --dry-run / --yes"
        echo "  --local      local dev: PostgreSQL + backend + frontend, hot reload"
        echo "  --prod       build the frontend, run backend + Caddy in Docker"
        echo
        echo "Documentation: apps/site/content/docs/en/reference/infra/NuxiPro_CLI.md"
        exit 0
      fi
      ;;
    *)
      # Unknown options are only allowed after --setup: scripts/setup.sh
      # validates them and reports the ones it does not know either.
      if [ "$SETUP_FLAG" -eq 0 ]; then
        echo "ERROR: unknown option: $arg (supported: --setup, --local, --prod, --help)"
        exit 1
      fi
      ;;
  esac
done
if [ "$SETUP_FLAG" -eq 1 ] && [ -n "$MODE_FLAG" ]; then
  echo "ERROR: --setup cannot be combined with $MODE_FLAG."
  exit 1
fi
if [ -n "$MODE_FLAG" ]; then
  if [ "$MODE_FLAG" = "--prod" ]; then
    MODE_CHOICE=1
  else
    MODE_CHOICE=0
  fi
fi

# The script lives in Core/, next to docker-compose.dev.yml
CORE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$CORE_DIR/apps"
BACKEND_DIR="$CORE_DIR/apps/backend"
FRONTEND_DIR="$CORE_DIR/apps/web-frontend"
BACKEND_DEV_ENV="$BACKEND_DIR/.env.development"
FRONTEND_DEV_ENV="$FRONTEND_DIR/.env.development"
# Deployment-mode files: these are the ones Docker Compose and `bun run build`
# read, as opposed to the .env.development files above.
BACKEND_ENV="$BACKEND_DIR/.env"
BACKEND_ENV_EXAMPLE="$BACKEND_DIR/.env.example"
FRONTEND_ENV="$FRONTEND_DIR/.env"
CADDY_DIR="$APP_DIR/caddy"
CADDY_ENV="$CADDY_DIR/.env"
CADDY_ENV_EXEMPLE="$CADDY_DIR/.env.exemple"
CADDY_SITE="$CADDY_DIR/site"

# ASCII banner on purpose: the same output on a Linux console (its font has no
# Unicode block glyphs), a serial line, SSH or a GUI terminal — never boxes.
cat <<'EOF'
  _|      _|  _|    _|  _|      _|  _|_|_|  _|_|_|    _|_|_|      _|_|
  _|_|    _|  _|    _|    _|  _|      _|    _|    _|  _|    _|  _|    _|
  _|  _|  _|  _|    _|      _|        _|    _|_|_|    _|_|_|    _|    _|
  _|    _|_|  _|    _|    _|  _|      _|    _|        _|    _|  _|    _|
  _|      _|    _|_|    _|      _|  _|_|_|  _|        _|    _|    _|_|
=== NuxiPro environment launcher ===
EOF
echo "Project: $CORE_DIR"

if [ ! -f "$CORE_DIR/docker-compose.dev.yml" ]; then
  echo "ERROR: docker-compose.dev.yml not found. Put this script in the Core/ folder."
  exit 1
fi

# --- Setup mode ---------------------------------------------------------------
# One place runs scripts/setup.sh, whether it came from the flag or from the
# menu: this file stays the only entry point and scripts/ is never run
# directly by the user. Its own traps apply from here on.
run_setup() {
  if [ ! -f "$CORE_DIR/scripts/setup.sh" ]; then
    echo "ERROR: scripts/setup.sh not found in $CORE_DIR."
    echo "Restore it (git checkout scripts/setup.sh), then run this script again."
    exit 1
  fi
  exec bash "$CORE_DIR/scripts/setup.sh" "$@"
}

# --setup leaves this file for scripts/setup.sh: the prerequisite gate below
# must not run, because a missing tool is exactly what this mode fixes. Every
# argument is forwarded, so any order works (--setup --dry-run included).
if [ "$SETUP_FLAG" -eq 1 ]; then
  run_setup "$@"
fi

# --- Mode selection -----------------------------------------------------------
# The menu is the first thing that can change anything: until an option is
# selected the script has started no container, written no .env file and
# touched no database.
# Plain ASCII and lines under 80 columns: the same output on a Linux console,
# a serial line, SSH or a GUI terminal, with no wrapping to break the redraw.
# $1 = selected entry (0-2), -1 = none (numbered prompt).
draw_menu() {
  local i mark
  printf '%s\n\n' "NuxiPro - choose what to run"
  for i in 0 1 2; do
    if [ "$i" -eq "$1" ]; then mark=">"; else mark=" "; fi
    case "$i" in
      0) printf ' %s 1) Local development       hot reload, to test the tool\n' "$mark" ;;
      1) printf ' %s 2) Production deployment   Docker stack behind Caddy\n' "$mark" ;;
      2) printf ' %s 3) System setup            install missing tools (sudo)\n' "$mark" ;;
    esac
  done
}

# Arrows or j/k move, 1/2/3 or l/p/s jump (letters because digits need Shift on
# AZERTY), Enter selects. Ctrl+C, q and Esc leave without running anything.
choose_mode_keys() {
  local sel=0 key rest
  stty -echo -icanon min 1 time 0 2>/dev/null || true
  draw_menu "$sel"
  printf '\n %s\n' "Up/Down j/k - 1/2/3 l/p/s - Enter: select - q: quit"
  while true; do
    # EOF (closed input) is not Enter: never start something by accident.
    IFS= read -rsn1 key || quit_without_action 130
    case "$key" in
      "" | $'\r' | $'\n') break ;;
      $'\e')
        # A lone Esc times out; arrows send "[A"/"[B" (or "OA"/"OB" in
        # application mode). Whole seconds: bash 3.2 (macOS) has no fractions.
        rest=""
        IFS= read -rsn2 -t 1 rest || true
        case "$rest" in
          "")           quit_without_action 0 ;;
          "[A" | "OA")  sel=$(( (sel + 2) % 3 )) ;;
          "[B" | "OB")  sel=$(( (sel + 1) % 3 )) ;;
        esac
        ;;
      k | K) sel=$(( (sel + 2) % 3 )) ;;
      j | J) sel=$(( (sel + 1) % 3 )) ;;
      1 | l | L) sel=0 ;;
      2 | p | P) sel=1 ;;
      3 | s | S) sel=2 ;;
      q | Q) quit_without_action 0 ;;
      *) ;;
    esac
    # 7 lines: title + blank + 3 entries + blank + hint.
    printf '\033[7A\r\033[J'
    draw_menu "$sel"
    printf '\n %s\n' "Up/Down j/k - 1/2/3 l/p/s - Enter: select - q: quit"
  done
  MODE_CHOICE=$sel
}

# No cursor control available (TERM=dumb, odd console, serial tool): same
# choices, plain numbered prompt, nothing to redraw.
choose_mode_numbered() {
  local answer
  draw_menu -1
  while true; do
    printf '\nChoice [1-3, q to quit]: '
    IFS= read -r answer || quit_without_action 130
    case "$answer" in
      1 | l | L) MODE_CHOICE=0; return ;;
      2 | p | P) MODE_CHOICE=1; return ;;
      3 | s | S) MODE_CHOICE=2; return ;;
      q | Q) quit_without_action 0 ;;
    esac
  done
}

choose_mode() {
  STTY_SAVED="$(stty -g 2>/dev/null || true)"
  if [ -z "$STTY_SAVED" ] || [ "${TERM:-dumb}" = "dumb" ]; then
    STTY_SAVED=""
    choose_mode_numbered
    return
  fi
  choose_mode_keys
  stty "$STTY_SAVED" 2>/dev/null || true
  STTY_SAVED=""
}

if [ "$MODE_CHOICE" -eq -1 ]; then
  if [ ! -t 0 ]; then
    echo "ERROR: no terminal attached, so the menu cannot be shown."
    echo "Run it with --setup, --local or --prod when there is no keyboard."
    exit 2
  fi
  choose_mode
fi

# "System setup" from the menu: the same isolated script as --setup, no extra
# argument, and no prerequisite gate in front of it — a missing tool is exactly
# what this entry exists for. exec replaces this process, so nothing below
# (.env files, database, containers) is ever reached from this entry.
if [ "$MODE_CHOICE" -eq 2 ]; then
  run_setup
fi

# --- Prerequisites, before anything runs --------------------------------------
# Local and production need Docker, Node.js and openssl, so a missing tool is
# reported here — after the menu, because "System setup" must stay reachable
# when one is missing. Everything below is read-only: `command -v` is a shell
# builtin, the whole gate costs about 0.16 s, and nothing is written to disk
# before the final Enter.
echo "Checking prerequisites..."

MISSING=""
for tool in docker node openssl; do
  command -v "$tool" >/dev/null 2>&1 || MISSING="$MISSING $tool"
done
# curl exists only to download Bun: skip it when Bun is already installed.
if ! bun -v >/dev/null 2>&1 && [ ! -x "$HOME/.bun/bin/bun" ]; then
  command -v curl >/dev/null 2>&1 || MISSING="$MISSING curl"
fi

if [ -n "$MISSING" ]; then
  echo "ERROR: missing required tool(s):${MISSING}"
  for tool in $MISSING; do
    case "$tool" in
      docker)  echo "  docker   https://docs.docker.com/engine/install/" ;;
      node)    echo "  node     https://nodejs.org (^22.18, ^24.11 or >=26)" ;;
      openssl) echo "  openssl  https://www.openssl.org/source/" ;;
      curl)    echo "  curl     https://curl.se/download.html" ;;
    esac
  done
  PRESENT=""
  for tool in docker node openssl curl; do
    case " $MISSING " in *" $tool "*) ;; *) PRESENT="$PRESENT $tool" ;; esac
  done
  echo "Present:${PRESENT}"
  echo "Automated: ./NuxiPro_CLI.sh --setup — shows the plan, then sudo (Debian"
  echo "           only for now, pacman comes later)"
  echo "Manual:    install the missing tools above from their links, then run this script again."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  # In the docker group but this session predates it: sg grants the group to
  # one command without a re-login, so rerun this script through it.
  # NUXIPRO_SG_RETRY stops any loop if it still cannot reach the daemon.
  if [ "${NUXIPRO_SG_RETRY:-0}" -eq 0 ] &&
    command -v sg >/dev/null 2>&1 &&
    getent group docker 2>/dev/null | grep -qw "$(id -un)"; then
    echo "  Docker group not active in this session — restarting with sg docker..."
    exec sg docker -c "NUXIPRO_MODE=$MODE_CHOICE NUXIPRO_SG_RETRY=1 $(printf '%q ' "$0" "$@")"
  fi
  echo "ERROR: Docker is not running or this user cannot access it."
  echo "Start it (systemctl start docker, or Docker Desktop), or run"
  echo "./NuxiPro_CLI.sh --setup ('System setup' in the menu), then run this again."
  exit 1
fi

# Vite+ runs on Node.js even though Bun remains the package manager/runtime.
if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit((major === 22 && minor >= 18) || (major === 24 && minor >= 11) || major >= 26 ? 0 : 1)'; then
  echo "ERROR: Node.js $(node --version) is unsupported by Vite+. Use ^22.18, ^24.11, or >=26."
  echo "Run ./NuxiPro_CLI.sh --setup ('System setup' in the menu) to install one."
  exit 1
fi

echo "  Tools OK"

if [ "$MODE_CHOICE" -eq 1 ]; then
  STACK=1
  TOTAL=5
else
  STACK=0
  TOTAL=4
fi

# Same directive in both modes, but only the files this mode actually reads:
# pointing at files that do not exist yet just wastes the user's time.
if [ "$STACK" -eq 1 ]; then
  cat <<'EOF'

Before you start — the only thing to check yourself: the .env files.
  apps/caddy/.env              Caddy domains (APP_DOMAINE / API_DOMAINE)
  apps/backend/.env            DB + auth URLs (POSTGRES_*, BETTER_AUTH_URL)
  apps/web-frontend/.env       API URLs inlined into the bundle
  apps/backend/cert/ca.pem     database CA (required off localhost)

Everything else is done by the script.
What every file is for: apps/global-doc/infra/env-files.md

EOF
else
  cat <<'EOF'

Before you start — the only thing to check yourself: the .env files.
  apps/backend/.env.development      local DB + auth URLs (created for you)
  apps/web-frontend/.env.development local API URLs (created for you)

Everything else is done by the script.
What every file is for: apps/global-doc/infra/env-files.md

EOF
fi

# Interactive only: the flags (--local / --prod) are the non-interactive path
# and must not wait for a key.
if [ -z "$MODE_FLAG" ]; then
  printf "Press Enter to start, q or Ctrl+C to quit: "
  if ! IFS= read -r _confirm; then
    quit_without_action 130
  fi
  case "$_confirm" in q | Q) quit_without_action 0 ;; esac
fi

STARTED=1

# --- 1. Dependencies ---------------------------------------------------------
echo "[1/$TOTAL] Installing dependencies..."

# The gate above only looked: this is the first step allowed to write, so Bun is
# installed here and never before the menu.
if ! bun -v >/dev/null 2>&1; then
  if [ -x "$HOME/.bun/bin/bun" ]; then
    export PATH="$HOME/.bun/bin:$PATH" # installed, just not in this shell's PATH
  else
    echo "  Bun is not installed. Installing Bun..."
    # Same rule as scripts/setup.sh: download to a temp file, show its sha256,
    # then run it — never pipe a download straight into bash.
    bun_installer="$(mktemp "${TMPDIR:-/tmp}/nuxipro-bun.XXXXXX")"
    if ! curl -fsSL --max-time 120 -o "$bun_installer" https://bun.sh/install; then
      rm -f "$bun_installer"
      echo "ERROR: cannot download https://bun.sh/install"
      exit 1
    fi
    if command -v sha256sum >/dev/null 2>&1; then
      echo "  installer sha256: $(sha256sum "$bun_installer" | cut -d' ' -f1)"
    elif command -v shasum >/dev/null 2>&1; then
      echo "  installer sha256: $(shasum -a 256 "$bun_installer" | cut -d' ' -f1)"
    fi
    if ! bash "$bun_installer"; then
      rm -f "$bun_installer"
      echo "ERROR: the Bun installer failed"
      exit 1
    fi
    rm -f "$bun_installer"
    # Make bun available now, and in the terminals opened below
    export BUN_INSTALL="$HOME/.bun"
    export PATH="$BUN_INSTALL/bin:$PATH"
  fi
fi
echo "  Bun OK ($(bun -v))"

cd "$CORE_DIR"
bun install

# --- 2. .env files ------------------------------------------------------------
echo "[2/$TOTAL] Creating .env files..."

# Read one value from an .env file (inline comments removed).
env_val() {
  awk -F= -v key="$1" '
    $1 == key {
      sub(/^[^=]*=/, "")
      sub(/[[:space:]]+#.*/, "")
      sub(/^[[:space:]]+/, "")
      sub(/[[:space:]]+$/, "")
      print
      exit
    }
  ' "$2"
}

# Set one key without disturbing the other local settings. Duplicate copies of
# that key are collapsed so Vite/Bun cannot pick a stale URL by accident.
set_env_val() {
  local file="$1" key="$2" value="$3" tmp
  tmp="$(mktemp "${file}.XXXXXX")"
  awk -v key="$key" -v value="$value" '
    BEGIN { found = 0 }
    index($0, key "=") == 1 {
      if (!found) {
        print key "=" value
        found = 1
      }
      next
    }
    { print }
    END {
      if (!found) print key "=" value
    }
  ' "$file" > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}

# Backend development settings are separate from apps/backend/.env, which the
# Docker/Caddy deployment uses.
if [ ! -f "$BACKEND_DEV_ENV" ]; then
  require_file "$BACKEND_DIR/.env.example" "backend env template"
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DEV_ENV"
  echo "  Copied .env.example to backend/.env.development"
fi

SECRET="$(env_val BETTER_AUTH_SECRET "$BACKEND_DEV_ENV")"
if [ -z "$SECRET" ] || [[ "$SECRET" == *"openssl rand"* ]]; then
  set_env_val "$BACKEND_DEV_ENV" BETTER_AUTH_SECRET "$(openssl rand -hex 32)"
  echo "  BETTER_AUTH_SECRET generated"
fi

PG_USER="$(env_val POSTGRES_USER "$BACKEND_DEV_ENV")"
PG_PASS="$(env_val POSTGRES_PASSWORD "$BACKEND_DEV_ENV")"
PG_HOST="$(env_val POSTGRES_HOST "$BACKEND_DEV_ENV")"
PG_PORT="$(env_val POSTGRES_PORT "$BACKEND_DEV_ENV")"
PG_DB="$(env_val POSTGRES_DB "$BACKEND_DEV_ENV")"
API_PORT="$(env_val PORT "$BACKEND_DEV_ENV")"

PG_USER="${PG_USER:-dev}"
PG_PASS="${PG_PASS:-dev}"
PG_HOST="${PG_HOST:-localhost}"
PG_PORT="${PG_PORT:-5432}"
PG_DB="${PG_DB:-nuxipro}"
API_PORT="${API_PORT:-8080}"

# Both are used in a URL and in a /dev/tcp probe: reject anything else.
case "$PG_PORT" in
  '' | *[!0-9]*)
    echo "ERROR: POSTGRES_PORT must be a number, got: $PG_PORT"
    exit 1
    ;;
esac
case "$API_PORT" in
  '' | *[!0-9]*)
    echo "ERROR: PORT must be a number, got: $API_PORT"
    exit 1
    ;;
esac

set_env_val "$BACKEND_DEV_ENV" POSTGRES_USER "$PG_USER"
set_env_val "$BACKEND_DEV_ENV" POSTGRES_PASSWORD "$PG_PASS"
set_env_val "$BACKEND_DEV_ENV" POSTGRES_HOST "$PG_HOST"
set_env_val "$BACKEND_DEV_ENV" POSTGRES_PORT "$PG_PORT"
set_env_val "$BACKEND_DEV_ENV" POSTGRES_DB "$PG_DB"
set_env_val "$BACKEND_DEV_ENV" PORT "$API_PORT"

DATABASE_URL="$(
  PG_USER="$PG_USER" PG_PASS="$PG_PASS" PG_HOST="$PG_HOST" \
    PG_PORT="$PG_PORT" PG_DB="$PG_DB" \
    node -e '
      const { PG_USER, PG_PASS, PG_HOST, PG_PORT, PG_DB } = process.env;
      const url = new URL(
        `postgresql://${encodeURIComponent(PG_USER)}:${encodeURIComponent(PG_PASS)}@${PG_HOST}:${PG_PORT}/${encodeURIComponent(PG_DB)}`,
      );
      process.stdout.write(url.toString());
    '
)"
set_env_val "$BACKEND_DEV_ENV" DATABASE_URL "$DATABASE_URL"
echo "  Local DATABASE_URL configured"

# Local dev deliberately uses HTTP directly to the host-native Bun API.
# Production keeps its separate HTTPS/Caddy configuration.
set_env_val "$BACKEND_DEV_ENV" BETTER_AUTH_URL "http://localhost:${API_PORT}/api/v1/auth"
set_env_val "$BACKEND_DEV_ENV" FRONTEND_URL_ALLOWED "http://localhost:8787"
chmod 600 "$BACKEND_DEV_ENV"

# Frontend development settings are mode-specific, so production builds do not
# inherit localhost URLs from this launcher.
if [ ! -f "$FRONTEND_DEV_ENV" ]; then
  require_file "$FRONTEND_DIR/.env.exemple" "frontend env template"
  cp "$FRONTEND_DIR/.env.exemple" "$FRONTEND_DEV_ENV"
  echo "  Copied .env.exemple to web-frontend/.env.development"
fi

AUTH_URL="$(env_val BETTER_AUTH_URL "$BACKEND_DEV_ENV")"
# Hono RPC client adds the /api/v1 route prefix itself.
set_env_val "$FRONTEND_DEV_ENV" BACKEND_API_URL "http://localhost:${API_PORT}/"
set_env_val "$FRONTEND_DEV_ENV" BACKEND_AUTH_URL "$AUTH_URL"
chmod 600 "$FRONTEND_DEV_ENV"

FRONT_URL="http://localhost:8787"

# --- Reverse proxy (Caddy) ----------------------------------------------------
# The Caddyfile reads {$APP_DOMAINE} / {$API_DOMAINE} straight from
# apps/caddy/.env, and docker-compose.yml loads that file as the caddy service's
# env_file. Without it the stack cannot start.
if [ ! -f "$CADDY_ENV_EXEMPLE" ]; then
  cat > "$CADDY_ENV_EXEMPLE" <<'EOF'
# Domains served by Caddy. The Caddyfile reads these as {$APP_DOMAINE} and
# {$API_DOMAINE}; a DNS A record must point at this host for automatic HTTPS.
APP_DOMAINE=app.dev.localhost
API_DOMAINE=api.dev.localhost
EOF
  echo "  Created caddy/.env.exemple"
fi

if [ ! -f "$CADDY_ENV" ]; then
  cp "$CADDY_ENV_EXEMPLE" "$CADDY_ENV"
  echo "  Copied .env.exemple to caddy/.env"
fi

APP_DOM="$(env_val APP_DOMAINE "$CADDY_ENV")"
API_DOM="$(env_val API_DOMAINE "$CADDY_ENV")"
APP_DOM="${APP_DOM:-app.dev.localhost}"
API_DOM="${API_DOM:-api.dev.localhost}"

# These two become Caddy site blocks: reject anything that is not a hostname
# before it reaches the Caddyfile.
for domain_name in "$APP_DOM" "$API_DOM"; do
  case "$domain_name" in
    '' | .* | *- | *. | *[!A-Za-z0-9.-]*)
      echo "ERROR: invalid domain in $CADDY_ENV: $domain_name"
      exit 1
      ;;
  esac
done

set_env_val "$CADDY_ENV" APP_DOMAINE "$APP_DOM"
set_env_val "$CADDY_ENV" API_DOMAINE "$API_DOM"
chmod 600 "$CADDY_ENV"
echo "  Reverse proxy env ready: https://${APP_DOM} + https://${API_DOM} (started only with --prod)"

# --- Deployment-mode backend env ----------------------------------------------
if [ ! -f "$BACKEND_ENV" ]; then
  cp "$BACKEND_ENV_EXAMPLE" "$BACKEND_ENV"
  echo "  Created backend/.env from .env.example — set POSTGRES_* for your database"
fi

BACKEND_SECRET="$(env_val BETTER_AUTH_SECRET "$BACKEND_ENV")"
if [ -z "$BACKEND_SECRET" ] || [[ "$BACKEND_SECRET" == *"openssl rand"* ]]; then
  set_env_val "$BACKEND_ENV" BETTER_AUTH_SECRET "$(openssl rand -hex 32)"
  echo "  BETTER_AUTH_SECRET generated in backend/.env"
fi

# Keep these in step with the reverse proxy domains: better-auth validates the
# frontend origin against FRONTEND_URL_ALLOWED, and that origin is the
# APP_DOMAINE site. Written only when they differ, so an existing file (and any
# comment on the line) is left untouched.
WANT_AUTH_URL="https://${API_DOM}/api/v1/auth"
if [ "$(env_val BETTER_AUTH_URL "$BACKEND_ENV")" != "$WANT_AUTH_URL" ]; then
  set_env_val "$BACKEND_ENV" BETTER_AUTH_URL "$WANT_AUTH_URL"
  echo "  BETTER_AUTH_URL set to ${WANT_AUTH_URL}"
fi

WANT_ALLOWED="https://${APP_DOM}"
if [ "$(env_val FRONTEND_URL_ALLOWED "$BACKEND_ENV")" != "$WANT_ALLOWED" ]; then
  set_env_val "$BACKEND_ENV" FRONTEND_URL_ALLOWED "$WANT_ALLOWED"
  echo "  FRONTEND_URL_ALLOWED set to ${WANT_ALLOWED}"
fi
chmod 600 "$BACKEND_ENV"

# --- Deployment-mode frontend env ---------------------------------------------
# `bun run build` inlines these into the bundle Caddy serves. Vite loads .env in
# every mode and .env.development on top of it in dev, so the host-native dev
# server keeps its localhost URLs while the built bundle gets the proxy ones.
if [ ! -f "$FRONTEND_ENV" ]; then
  require_file "$FRONTEND_DIR/.env.exemple" "frontend env template"
  cp "$FRONTEND_DIR/.env.exemple" "$FRONTEND_ENV"
  echo "  Created web-frontend/.env (deployment mode)"
fi

WANT_API_URL="https://${API_DOM}/"
if [ "$(env_val BACKEND_API_URL "$FRONTEND_ENV")" != "$WANT_API_URL" ]; then
  set_env_val "$FRONTEND_ENV" BACKEND_API_URL "$WANT_API_URL"
  echo "  BACKEND_API_URL set to ${WANT_API_URL}"
fi

WANT_FRONT_AUTH="https://${API_DOM}/api/v1/auth"
if [ "$(env_val BACKEND_AUTH_URL "$FRONTEND_ENV")" != "$WANT_FRONT_AUTH" ]; then
  set_env_val "$FRONTEND_ENV" BACKEND_AUTH_URL "$WANT_FRONT_AUTH"
  echo "  BACKEND_AUTH_URL set to ${WANT_FRONT_AUTH}"
fi
chmod 600 "$FRONTEND_ENV"

# --- 3. Database (Docker) -----------------------------------------------------
# Local mode starts its own PostgreSQL (docker-compose.dev.yml) and waits for
# its healthcheck. Prod mode never touches that container: bun db:deploy reads
# apps/backend/.env and migrates the deployment database (often external), so
# starting the dev container there would only waste RAM and wait for nothing.
if [ "$STACK" -eq 0 ]; then
  echo "[3/$TOTAL] Starting PostgreSQL (Docker) and applying migrations..."
  docker compose --env-file "$BACKEND_DEV_ENV" -f "$CORE_DIR/docker-compose.dev.yml" up -d db

  # Wait for the database to be READY, not merely reachable. Docker's port proxy
  # opens the host port as soon as the container starts, so a bare TCP check
  # succeeds while PostgreSQL is still initializing inside — which is exactly how
  # the first migration after a fresh volume failed.
  printf "  Waiting for the database"
  DB_READY=0
  DB_STATUS="unknown"
  for i in $(seq 1 30); do
    DB_CID="$(docker compose --env-file "$BACKEND_DEV_ENV" -f "$CORE_DIR/docker-compose.dev.yml" ps -q db 2>/dev/null || true)"
    DB_STATUS="$(
      docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' \
        "$DB_CID" 2>/dev/null || echo unknown
    )"
    if [ "$DB_STATUS" = "healthy" ]; then
      DB_READY=1
      break
    fi
    printf "."
    sleep 1
  done
  echo
  if [ "$DB_READY" -ne 1 ]; then
    echo "ERROR: PostgreSQL did not become ready (last status: ${DB_STATUS})."
    docker compose --env-file "$BACKEND_DEV_ENV" -f "$CORE_DIR/docker-compose.dev.yml" logs --tail=50 db
    exit 1
  fi
  echo "  PostgreSQL ready at ${PG_HOST}:${PG_PORT}"
else
  echo "[3/$TOTAL] Migrating the deployment database (no local container)..."
fi

# Each mode migrates its own database: drizzle-kit reads .env.development
# (local container), migrate-db.ts reads .env (deployment database). The two use
# different journal tables, so one migration is never applied to the other.
if [ "$STACK" -eq 1 ]; then
  echo "  Applying database migrations (bun db:deploy)..."
  (cd "$BACKEND_DIR" && bun db:deploy)
else
  echo "  Applying database migrations (bun db:migrate)..."
  (cd "$BACKEND_DIR" && bun db:migrate)
fi

if [ "$STACK" -eq 1 ]; then
  # --- 4. Frontend bundle for Caddy --------------------------------------------
  echo "[4/$TOTAL] Building the frontend..."
  cd "$FRONTEND_DIR"
  bun run build

  # The proxy URLs are inlined at build time, so assert that the bundle really
  # carries the reverse-proxy origin. (Scanning for "localhost" would false
  # positive on library fallbacks such as `window.origin ?? "http://localhost"`.)
  if ! grep -rqF "https://${API_DOM}/" "$FRONTEND_DIR/dist/assets"; then
    echo "ERROR: the bundle does not contain https://${API_DOM}/."
    echo "Check $FRONTEND_ENV (BACKEND_API_URL / BACKEND_AUTH_URL), then rerun."
    exit 1
  fi

  # apps/caddy/site is bind-mounted at /srv in the Caddy container. Purge and copy
  # from the host: `docker cp` would make the directory root-owned, and the
  # container runs with cap_drop: ALL, so it could never delete it again.
  # Never purge a path outside this checkout: CADDY_SITE comes from this file,
  # but an empty or wrong value must not turn `rm -rf` loose.
  case "${CADDY_SITE:-}" in
    "$CORE_DIR"/*) ;;
    *)
      echo "ERROR: refusing to purge an unexpected path: ${CADDY_SITE:-<empty>}"
      exit 1
      ;;
  esac
  if ! rm -rf "$CADDY_SITE/dist" 2>/dev/null; then
    echo "ERROR: cannot purge $CADDY_SITE/dist — it is root-owned by an older 'docker cp'."
    echo "Fix it once (throwaway container, no cap_drop):"
    echo "  docker run --rm --entrypoint sh -v \"\$PWD/apps/caddy/site:/srv\" \\"
    echo "    \"\$(docker inspect caddy --format '{{.Image}}')\" -c 'rm -rf /srv/dist'"
    exit 1
  fi
  mkdir -p "$CADDY_SITE"
  cp -R "$FRONTEND_DIR/dist" "$CADDY_SITE/dist"
  echo "  Published $(ls "$CADDY_SITE/dist/assets" | wc -l) assets to apps/caddy/site/dist"
  echo "  Bundle: $(ls "$CADDY_SITE/dist/assets" | grep -E '^index-.*\.js$' | head -1)"

  # --- 5. Docker stack -----------------------------------------------------------
  echo "[5/$TOTAL] Starting backend + Caddy..."
  cd "$CORE_DIR"
  # Refuse to start from a Compose file that does not parse.
  docker compose config --quiet
  docker compose up -d --build
  echo "  Stack up: https://${APP_DOM}"

  echo
  echo "=== Done (stack mode) ==="
  echo "Frontend: https://${APP_DOM}"
  echo "Backend:  https://${API_DOM}"
  echo "No dev terminal was opened: this mode runs the containers, not hot reload."
  echo "Stop it with: docker compose stop"
  exit 0
fi

# --- 4. Default terminal + launch --------------------------------------------
echo "[4/$TOTAL] Opening backend and frontend..."

# Avoid silently starting Vite on a fallback port: CORS is intentionally pinned
# to the development origin http://localhost:8787.
for port_name in "backend:$API_PORT" "frontend:8787"; do
  service="${port_name%%:*}"
  port="${port_name##*:}"
  if (echo > "/dev/tcp/127.0.0.1/${port}") >/dev/null 2>&1; then
    echo "ERROR: ${service} port ${port} is already in use."
    echo "Close the existing ${service} dev server, then rerun this script."
    exit 1
  fi
done

# Local mode must not leave the reverse proxy running: it serves another origin
# and another database, which is exactly the confusion this mode avoids.
# `stop` keeps the containers and the volumes — `docker compose start` (or a
# rerun with --prod) brings them back.
if docker ps --format '{{.Names}}' | grep -qx caddy ||
  docker ps --format '{{.Names}}' | grep -qx backend; then
  echo "  Stopping the Docker stack (caddy, backend) — local mode does not use it."
  docker compose stop
fi

echo
echo "=== Done ==="
echo "Backend:  http://localhost:${API_PORT}"
echo "Frontend: ${FRONT_URL}"
echo "Magic link in dev: copy the URL printed in the backend terminal."
echo

# Each service gets a small launcher script. A terminal then only has to run
# ONE file, which works the same way in every terminal emulator.
LAUNCH_DIR="$(mktemp -d)"

make_launcher() {
  local name="$1" title="$2" dir="$3"
  local file="$LAUNCH_DIR/$name.command"   # .command also opens in macOS Terminal
  cat > "$file" << EOF
#!/usr/bin/env bash
export PATH="$PATH"
printf '\033]0;%s\007' "$title"
cd "$dir" && bun run dev
exec bash
EOF
  chmod +x "$file"
  echo "$file"
}

# List every terminal emulator installed on the system.
# Read from the standard .desktop files (category TerminalEmulator), no names hardcoded.
find_terminals() {
  local dir f
  for dir in "${XDG_DATA_HOME:-$HOME/.local/share}" $(echo "${XDG_DATA_DIRS:-/usr/local/share:/usr/share}" | tr ':' ' '); do
    for f in "$dir"/applications/*.desktop; do
      [ -f "$f" ] || continue
      if grep -q '^Categories=.*TerminalEmulator' "$f"; then
        grep -m1 '^Exec=' "$f" | sed 's/^Exec=//' | cut -d' ' -f1
      fi
    done
  done
}

# Choose the terminal: the one this script is running in, else the first installed one
pick_terminal() {
  local all pid name
  all="$(find_terminals | while read -r c; do basename "$c"; done)"
  [ -n "$all" ] || return 0
  pid=$$
  while [ "$pid" -gt 1 ]; do
    name="$(basename "$(readlink "/proc/$pid/exe" 2>/dev/null || echo none)")"
    if echo "$all" | grep -qx "$name"; then
      echo "$name"
      return 0
    fi
    pid="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')"
    [ -n "$pid" ] || break
  done
  for name in $all; do
    if command -v "$name" >/dev/null 2>&1; then
      echo "$name"
      return 0
    fi
  done
}

# Run a launcher in a terminal. Terminals do not all take a command the same way
# (-e, nothing, --, start --), so each form is tried until a window stays open.
launch_in_terminal() {
  local term="$1" script="$2" args pid
  for args in "-e" "" "--" "start --"; do
    $term $args "$script" </dev/null >/dev/null 2>&1 &
    pid=$!
    sleep 1
    if kill -0 "$pid" 2>/dev/null; then return 0; fi   # still running: window is open
    if wait "$pid"; then return 0; fi                    # client exited cleanly: window is open
  done
  return 1
}

# Pick how to open windows (once)
MODE="generic"
TERM_BIN=""
if [ "$(uname)" = "Darwin" ]; then
  MODE="mac"                                  # opens the default app for .command files
  TERM_LABEL="macOS default terminal"
elif [ -z "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  MODE="none"                                 # SSH / server / TTY: no window can open
elif command -v xdg-terminal-exec >/dev/null 2>&1; then
  MODE="xdg"                                  # freedesktop default terminal launcher
  TERM_LABEL="xdg-terminal-exec"
else
  if command -v x-terminal-emulator >/dev/null 2>&1; then
    TERM_BIN="x-terminal-emulator"            # Debian / Ubuntu default terminal
  else
    TERM_BIN="$(pick_terminal)"
  fi
  TERM_LABEL="$TERM_BIN"
fi

# Open one window running a service
open_window() {
  local script
  script="$(make_launcher "$1" "$2" "$3")"
  case "$MODE" in
    mac)     open "$script" ;;
    xdg)     xdg-terminal-exec "$script" </dev/null >/dev/null 2>&1 & ;;
    generic) [ -n "$TERM_BIN" ] && launch_in_terminal "$TERM_BIN" "$script" ;;
  esac
}

if [ "$MODE" = "none" ] || { [ "$MODE" = "generic" ] && [ -z "$TERM_BIN" ]; }; then
  OPENED=1
else
  echo "Default terminal: $TERM_LABEL"
  OPENED=0
  if open_window "backend" "NuxiPro - Backend" "$BACKEND_DIR"; then
    open_window "frontend" "NuxiPro - Frontend" "$FRONTEND_DIR" || OPENED=1
  else
    OPENED=1
  fi
fi

# No terminal could be opened: run both services in the current terminal
if [ "$OPENED" -ne 0 ]; then
  echo "No graphical terminal available: backend + frontend run in this terminal"
  echo "(logs are mixed, Ctrl+C stops everything)."
  (cd "$BACKEND_DIR" && bun run dev) &
  BACKEND_PID=$!
  cd "$FRONTEND_DIR" && bun run dev
fi
