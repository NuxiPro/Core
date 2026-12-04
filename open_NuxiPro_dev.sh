#!/usr/bin/env bash
# =============================================================================
# NuxiPro - Dev environment launcher
# 1. Check Docker, install Bun if it is missing
# 2. Install dependencies
# 3. Copy the .env templates and edit a few values inside the copies
# 4. Start PostgreSQL (Docker) and wait until it is ready
# 5. Open backend and frontend in the default terminal
# Run once: chmod +x open_NuxiPro_dev.sh   then: ./open_NuxiPro_dev.sh
# =============================================================================

set -e

# The script lives in Core/, next to docker-compose.dev.yml
CORE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$CORE_DIR/app/backend"
FRONTEND_DIR="$CORE_DIR/app/web-frontend"

echo "=== NuxiPro: preparing the dev environment ==="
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
echo "  Docker OK"

# Install Bun if it is missing
if ! command -v bun >/dev/null 2>&1; then
  echo "  Bun is not installed. Installing Bun..."
  curl -fsSL https://bun.sh/install | bash
  # Make bun available now, and in the terminals opened below
  export BUN_INSTALL="$HOME/.bun"
  export PATH="$BUN_INSTALL/bin:$PATH"
fi
echo "  Bun OK ($(bun --version))"

# --- 2. Dependencies ---------------------------------------------------------
echo "[2/5] Installing dependencies..."
cd "$CORE_DIR"
bun install

# --- 3. .env files -----------------------------------------------------------
echo "[3/5] Creating .env files..."

# Read one value from an .env file (inline comments removed)
env_val() {
  grep -m1 "^$1=" "$2" | cut -d= -f2- | sed 's/ #.*//;s/^ *//;s/ *$//'
}

# Backend: copy the whole template, then edit it
if [ -f "$BACKEND_DIR/.env" ]; then
  echo "  Backend .env already exists, kept"
else
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
  echo "  Copied .env.example to backend/.env"

  # Generate the auth secret and put it in the copy (sed works on Linux and macOS)
  SECRET="$(openssl rand -base64 32)"
  sed -i.bak "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=${SECRET}|" "$BACKEND_DIR/.env"
  rm -f "$BACKEND_DIR/.env.bak"
  echo "  BETTER_AUTH_SECRET generated"

  # Add DATABASE_URL, built from the POSTGRES_* values of the copy
  PG_USER="$(env_val POSTGRES_USER "$BACKEND_DIR/.env")"
  PG_PASS="$(env_val POSTGRES_PASSWORD "$BACKEND_DIR/.env")"
  PG_HOST="$(env_val POSTGRES_HOST "$BACKEND_DIR/.env")"
  PG_PORT="$(env_val POSTGRES_PORT "$BACKEND_DIR/.env")"
  PG_DB="$(env_val POSTGRES_DB "$BACKEND_DIR/.env")"
  echo "DATABASE_URL=postgresql://${PG_USER}:${PG_PASS}@${PG_HOST}:${PG_PORT}/${PG_DB}" >> "$BACKEND_DIR/.env"
  echo "  DATABASE_URL added"
fi

# Frontend: copy the whole template, then add the backend URLs
if [ -f "$FRONTEND_DIR/.env" ]; then
  echo "  Frontend .env already exists, kept"
else
  cp "$FRONTEND_DIR/.env.exemple" "$FRONTEND_DIR/.env"
  echo "  Copied .env.exemple to web-frontend/.env"

  API_PORT="$(env_val PORT "$BACKEND_DIR/.env")"
  AUTH_URL="$(env_val BETTER_AUTH_URL "$BACKEND_DIR/.env")"
  echo "BACKEND_API_URL=http://localhost:${API_PORT}/api/v1" >> "$FRONTEND_DIR/.env"
  echo "BACKEND_AUTH_URL=${AUTH_URL}" >> "$FRONTEND_DIR/.env"
  echo "  BACKEND_API_URL and BACKEND_AUTH_URL added"
fi

# Values used below, always read from the backend .env
PG_HOST="$(env_val POSTGRES_HOST "$BACKEND_DIR/.env")"
PG_PORT="$(env_val POSTGRES_PORT "$BACKEND_DIR/.env")"
API_PORT="$(env_val PORT "$BACKEND_DIR/.env")"
FRONT_URL="$(env_val FRONTEND_URL_ALLOWED "$BACKEND_DIR/.env")"

# --- 4. Database (Docker) ----------------------------------------------------
echo "[4/5] Starting PostgreSQL (Docker)..."
docker compose -f docker-compose.dev.yml up -d
docker ps

# Loading: wait until the database port answers (30 seconds max)
printf "  Waiting for the database"
for i in $(seq 1 30); do
  if (echo > "/dev/tcp/${PG_HOST}/${PG_PORT}") >/dev/null 2>&1; then
    break
  fi
  printf "."
  sleep 1
done
echo
echo "  Database check finished (${PG_HOST}:${PG_PORT})"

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
