#!/usr/bin/env bash
# =============================================================================
# NuxiPro - Dev environment launcher
# 1. Check Docker, install Bun if it is missing
# 2. Install dependencies
# 3. Create/update ignored .env.development files, leaving container .env untouched
# 4. Start PostgreSQL (Docker) and wait until it is ready
# 5. Open backend and frontend in the default terminal
# Run once: chmod +x open_NuxiPro_dev.sh   then: ./open_NuxiPro_dev.sh
# =============================================================================

set -Eeuo pipefail

# The script lives in Core/, next to docker-compose.dev.yml
CORE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$CORE_DIR/app"
BACKEND_DIR="$CORE_DIR/app/backend"
FRONTEND_DIR="$CORE_DIR/app/web-frontend"
BACKEND_DEV_ENV="$BACKEND_DIR/.env.development"
FRONTEND_DEV_ENV="$FRONTEND_DIR/.env.development"
APP_ENV="$APP_DIR/.env"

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
echo "[1/5] Checking prerequisites..."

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
echo "[2/5] Installing dependencies..."
cd "$CORE_DIR"
bun install

# --- 3. .env files -----------------------------------------------------------
echo "[3/5] Creating .env files..."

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

# --- 4. Database (Docker) ----------------------------------------------------
echo "[4/5] Starting PostgreSQL (Docker)..."
docker compose --env-file "$BACKEND_DEV_ENV" -f "$CORE_DIR/docker-compose.dev.yml" up -d db

# Wait for the database port (30 seconds max).
printf "  Waiting for the database"
DB_READY=0
for i in $(seq 1 30); do
  if (echo > "/dev/tcp/${PG_HOST}/${PG_PORT}") >/dev/null 2>&1; then
    DB_READY=1
    break
  fi
  printf "."
  sleep 1
done
echo
if [ "$DB_READY" -ne 1 ]; then
  echo "ERROR: PostgreSQL did not become ready at ${PG_HOST}:${PG_PORT}."
  docker compose --env-file "$BACKEND_DEV_ENV" -f "$CORE_DIR/docker-compose.dev.yml" logs --tail=50 db
  exit 1
fi
echo "  PostgreSQL ready at ${PG_HOST}:${PG_PORT}"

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

# --- 5. Default terminal + launch --------------------------------------------
echo "[5/5] Opening backend and frontend..."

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
