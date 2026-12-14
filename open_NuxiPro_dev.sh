#!/usr/bin/env bash
# =============================================================================
# NuxiPro - Dev environment launcher
#
# Default — local development, NO reverse proxy:
#   1. Check Docker, install Bun if it is missing
#   2. Install dependencies
#   3. Create/update every ignored .env file (backend, frontend, reverse proxy)
#   4. Start PostgreSQL (Docker), wait until it is ready, apply migrations
#   5. Open backend and frontend in the default terminal (hot reload)
#
# With --stack — deployment rehearsal behind Caddy:
#   1-4 as above
#   5. Build the frontend and publish it to app/caddy/site/
#   6. Start the Docker stack (backend + Caddy); no dev terminal is opened
#
# The two modes are mutually exclusive on purpose. Local mode talks to
# PostgreSQL on localhost; the stack talks to the deployment database. Running
# both at once means two backends, two frontends and two different sets of
# users — which is where the reverse-proxy confusion came from.
#
# Run once: chmod +x open_NuxiPro_dev.sh
#   ./open_NuxiPro_dev.sh           # local hot reload (default)
#   ./open_NuxiPro_dev.sh --stack   # Caddy + backend in Docker
# =============================================================================

set -Eeuo pipefail

# --- Mode ---------------------------------------------------------------------
# Default: local hot reload (PostgreSQL + backend + frontend), no reverse proxy.
# --stack:  build the frontend, then run backend + Caddy in Docker instead.
STACK=0
TOTAL=5
for arg in "$@"; do
  case "$arg" in
    --stack)
      STACK=1
      TOTAL=6
      ;;
    -h|--help)
      echo "Usage: $0 [--stack]"
      echo "  (no option)  local dev: PostgreSQL + backend + frontend, hot reload"
      echo "  --stack      build the frontend, run backend + Caddy in Docker"
      exit 0
      ;;
    *)
      echo "ERROR: unknown option: $arg (supported: --stack, --help)"
      exit 1
      ;;
  esac
done

# The script lives in Core/, next to docker-compose.dev.yml
CORE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$CORE_DIR/app"
BACKEND_DIR="$CORE_DIR/app/backend"
FRONTEND_DIR="$CORE_DIR/app/web-frontend"
BACKEND_DEV_ENV="$BACKEND_DIR/.env.development"
FRONTEND_DEV_ENV="$FRONTEND_DIR/.env.development"
APP_ENV="$APP_DIR/.env"
# Deployment-mode files: these are the ones Docker Compose and `bun run build`
# read, as opposed to the .env.development files above.
BACKEND_ENV="$BACKEND_DIR/.env"
BACKEND_ENV_EXAMPLE="$BACKEND_DIR/.env.example"
FRONTEND_ENV="$FRONTEND_DIR/.env"
CADDY_DIR="$APP_DIR/caddy"
CADDY_ENV="$CADDY_DIR/.env"
CADDY_ENV_EXEMPLE="$CADDY_DIR/.env.exemple"
CADDY_SITE="$CADDY_DIR/site"

echo "===
▗▖  ▗▖▗▖ ▗▖▗▖  ▗▖▗▄▄▄▖▗▄▄▖ ▗▄▄▖  ▗▄▖
▐▛▚▖▐▌▐▌ ▐▌ ▝▚▞▘   █  ▐▌ ▐▌▐▌ ▐▌▐▌ ▐▌
▐▌ ▝▜▌▐▌ ▐▌  ▐▌    █  ▐▛▀▘ ▐▛▀▚▖▐▌ ▐▌
▐▌  ▐▌▝▚▄▞▘▗▞▘▝▚▖▗▄█▄▖▐▌   ▐▌ ▐▌▝▚▄▞▘

=== preparing the dev environment ==="
echo "Project: $CORE_DIR"

if [ ! -f "$CORE_DIR/docker-compose.dev.yml" ]; then
  echo "ERROR: docker-compose.dev.yml not found. Put this script in the Core/ folder."
  exit 1
fi

# --- 1. Prerequisites --------------------------------------------------------
echo "[1/$TOTAL] Checking prerequisites..."

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker is not installed. Install it and run this script again."
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "ERROR: Docker is not running or this user cannot access it."
  exit 1
fi
echo "  Docker OK"

for tool in curl openssl; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "ERROR: $tool is required. Install it and run this script again."
    exit 1
  fi
done

# Install Bun if it is missing
if ! command -v bun >/dev/null 2>&1; then
  echo "  Bun is not installed. Installing Bun..."
  curl -fsSL https://bun.sh/install | bash
  # Make bun available now, and in the terminals opened below
  export BUN_INSTALL="$HOME/.bun"
  export PATH="$BUN_INSTALL/bin:$PATH"
fi
echo "  Bun OK ($(bun --version))"

# Vite+ runs on Node.js even though Bun remains the package manager/runtime.
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Vite+ requires Node.js ^22.18, ^24.11, or >=26. Install a supported version."
  exit 1
fi
if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit((major === 22 && minor >= 18) || (major === 24 && minor >= 11) || major >= 26 ? 0 : 1)'; then
  echo "ERROR: Node.js $(node --version) is unsupported by Vite+. Use ^22.18, ^24.11, or >=26."
  exit 1
fi
echo "  Node.js OK ($(node --version))"

# --- 2. Dependencies ---------------------------------------------------------
echo "[2/$TOTAL] Installing dependencies..."
cd "$CORE_DIR"
bun install

# --- 3. .env files -----------------------------------------------------------
echo "[3/$TOTAL] Creating .env files..."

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

# Backend development settings are separate from app/backend/.env, which the
# Docker/Caddy deployment uses.
if [ ! -f "$BACKEND_DEV_ENV" ]; then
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

# Keep the app-level env file expected by the backend launcher.
if [ ! -f "$APP_ENV" ]; then
  cp "$FRONTEND_DIR/.env.exemple" "$APP_ENV"
  echo "  Copied frontend env template to app/.env"
fi

# Frontend development settings are mode-specific, so production builds do not
# inherit localhost URLs from this launcher.
if [ ! -f "$FRONTEND_DEV_ENV" ]; then
  cp "$FRONTEND_DIR/.env.exemple" "$FRONTEND_DEV_ENV"
  echo "  Copied .env.exemple to web-frontend/.env.development"
fi

AUTH_URL="$(env_val BETTER_AUTH_URL "$BACKEND_DEV_ENV")"
# Hono RPC client adds the /api/v1 route prefix itself.
set_env_val "$FRONTEND_DEV_ENV" BACKEND_API_URL "http://localhost:${API_PORT}/"
set_env_val "$FRONTEND_DEV_ENV" BACKEND_AUTH_URL "$AUTH_URL"
set_env_val "$APP_ENV" BACKEND_API_URL "http://localhost:${API_PORT}/"
set_env_val "$APP_ENV" BACKEND_AUTH_URL "$AUTH_URL"
chmod 600 "$APP_ENV" "$FRONTEND_DEV_ENV"

FRONT_URL="http://localhost:8787"

# --- Reverse proxy (Caddy) ----------------------------------------------------
# The Caddyfile reads {$APP_DOMAINE} / {$API_DOMAINE} straight from
# app/caddy/.env, and docker-compose.yml loads that file as the caddy service's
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
set_env_val "$CADDY_ENV" APP_DOMAINE "$APP_DOM"
set_env_val "$CADDY_ENV" API_DOMAINE "$API_DOM"
chmod 600 "$CADDY_ENV"
echo "  Reverse proxy env ready: https://${APP_DOM} + https://${API_DOM} (started only with --stack)"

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

# --- 4. Database (Docker) ----------------------------------------------------
echo "[4/$TOTAL] Starting PostgreSQL (Docker) and applying migrations..."
docker compose --env-file "$BACKEND_DEV_ENV" -f "$CORE_DIR/docker-compose.dev.yml" up -d db

# Wait for the database to be READY, not merely reachable. Docker's port proxy
# opens the host port as soon as the container starts, so a bare TCP check
# succeeds while PostgreSQL is still initializing inside — which is exactly how
# the first `bun db:deploy` after a fresh volume failed.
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

# Apply pending migrations instead of leaving that as a manual step. The
# backend resolves which database this targets from its own env files, so
# there is nothing extra to configure here.
echo "  Applying database migrations (bun db:deploy)..."
(cd "$BACKEND_DIR" && bun db:deploy)

if [ "$STACK" -eq 1 ]; then
  # --- 5. Frontend bundle for Caddy --------------------------------------------
  echo "[5/$TOTAL] Building the frontend..."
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

  # app/caddy/site is bind-mounted at /srv in the Caddy container. Purge and copy
  # from the host: `docker cp` would make the directory root-owned, and the
  # container runs with cap_drop: ALL, so it could never delete it again.
  if ! rm -rf "$CADDY_SITE/dist" 2>/dev/null; then
    echo "ERROR: cannot purge $CADDY_SITE/dist — it is root-owned by an older 'docker cp'."
    echo "Fix it once (throwaway container, no cap_drop):"
    echo "  docker run --rm --entrypoint sh -v \"\$PWD/app/caddy/site:/srv\" \\"
    echo "    \"\$(docker inspect caddy --format '{{.Image}}')\" -c 'rm -rf /srv/dist'"
    exit 1
  fi
  mkdir -p "$CADDY_SITE"
  cp -R "$FRONTEND_DIR/dist" "$CADDY_SITE/dist"
  echo "  Published $(ls "$CADDY_SITE/dist/assets" | wc -l) assets to app/caddy/site/dist"
  echo "  Bundle: $(ls "$CADDY_SITE/dist/assets" | grep -E '^index-.*\.js$' | head -1)"

  # --- 6. Docker stack -----------------------------------------------------------
  echo "[6/$TOTAL] Starting backend + Caddy..."
  cd "$CORE_DIR"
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

# --- 5. Default terminal + launch --------------------------------------------
echo "[5/$TOTAL] Opening backend and frontend..."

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
# rerun with --stack) brings them back.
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

if [ "$MODE" = "generic" ] && [ -z "$TERM_BIN" ]; then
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
  echo "No terminal could be opened, running in this terminal (Ctrl+C stops everything)."
  (cd "$BACKEND_DIR" && bun run dev) &
  BACKEND_PID=$!
  trap 'kill $BACKEND_PID 2>/dev/null' EXIT
  cd "$FRONTEND_DIR" && bun run dev
fi
