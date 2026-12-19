#!/usr/bin/env bash
# NuxiPro system setup — run only through the launcher:
#   ./NuxiPro_CLI.sh --setup [--dry-run] [--yes] [--help]
#
# Centralizes all required tools in the TOOLS array below (KISS).
# To add or remove a tool later, edit only TOOLS.
#
# Target: apt-get systems (Debian/Ubuntu). Never touches .env files, containers,
# or databases.
# Exit codes: 0 ok/--dry-run/--help, 1 failure, 130 Ctrl+C/SIGTERM/declined.

set -euo pipefail

# Configuration
# Default to 24 so Vite+ / engines.node checks pass even when 22 is too old.
NODE_MAJOR="${NODE_MAJOR:-24}"
NVM_VERSION="${NVM_VERSION:-v0.40.6}"

# Centralized tool registry: "name|check_command|installer_type|target"
# - installer_type: apt | nvm | bun
# - target: apt package name (for apt), Node major (for nvm), or unused (for bun)
TOOLS=(
  "curl|have curl|apt|curl"
  "openssl|have openssl|apt|openssl"
  "unzip|have unzip|apt|unzip"
  "docker|have docker|apt|docker.io"
  "docker compose|compose_ok|apt|docker-compose-v2"
  "node|node_ok|nvm|${NODE_MAJOR}"
  "bun|bun_ok|bun|~/.bun"
)

# Runtime state

STARTED=0
TMP_DIR=""
DRY_RUN=0
ASSUME_YES=0
MISSING_ITEMS=()
MISSING_NAMES=()
APT_PKGS=()
NEED_ROOT=0
PLAN_N=0

# Logging and helpers

info() {
  printf '%s\n' "$*"
}

step() {
  printf '  > %s\n' "$*"
}

warn() {
  printf '  ! %s\n' "$*"
}

die() {
  echo "ERROR: $*" >&2
  exit 1
}

have() {
  command -v "$1" >/dev/null 2>&1
}

run_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif have sudo; then
    sudo "$@"
  else
    die "needs root privileges, but neither root nor sudo is available"
  fi
}

cleanup_apt_cache() {
  # Remove downloaded .deb archives and apt lists to keep minimal hosts lean.
  if have apt-get; then
    step "cleaning temporary apt files"
    run_root apt-get clean
    run_root rm -rf /var/lib/apt/lists/*
  fi
}

cleanup() {
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf -- "$TMP_DIR"
  fi
}

on_interrupt() {
  echo
  if [ "$STARTED" -eq 0 ]; then
    echo "Nothing was done."
  else
    echo "Interrupted — rerun --setup, every step is idempotent."
  fi
  exit 130
}

trap cleanup EXIT
trap on_interrupt INT TERM

# CLI usage & parsing

usage() {
  cat <<'EOF'
Usage: ./NuxiPro_CLI.sh --setup [--dry-run] [--yes] [--help]

Installs the tools listed in TOOLS (inside scripts/setup.sh) on Debian/Ubuntu
using apt-get, nvm, and the official Bun installer.

  --dry-run  print tool status and planned actions, exit 0
  --yes      skip the confirmation prompt (sudo is still requested if needed)
  --help     show this help and exit 0

Never touches .env files, containers, or databases.
NuxiPro_CLI.sh is the only entry point; it forwards arguments here.
EOF
}

parse_args() {
  local arg
  for arg in "$@"; do
    case "$arg" in
      --setup) ;; # Forwarded by NuxiPro_CLI.sh.
      --dry-run) DRY_RUN=1 ;;
      --yes) ASSUME_YES=1 ;;
      -h|--help)
        usage
        exit 0
        ;;
      *)
        echo "ERROR: unknown option: $arg (supported: --dry-run, --yes, --help)" >&2
        exit 1
        ;;
    esac
  done
}

# Tool check functions

load_nvm_if_present() {
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh"
  fi
}

node_ok() {
  load_nvm_if_present
  have node || return 1
  node -e '
    const [m, n] = process.versions.node.split(".").map(Number);
    process.exit((m === 22 && n >= 18) || (m === 24 && n >= 11) || m >= 26 ? 0 : 1);
  ' 2>/dev/null
}

bun_ok() {
  if have bun; then
    return 0
  fi
  if [ -x "${HOME:-/nonexistent}/.bun/bin/bun" ]; then
    export PATH="$HOME/.bun/bin:$PATH"
    return 0
  fi
  return 1
}

compose_ok() {
  have docker && docker compose version >/dev/null 2>&1
}

daemon_ok() {
  have docker && docker info >/dev/null 2>&1
}

in_docker_group() {
  have getent && getent group docker 2>/dev/null | grep -qw "$(id -un)"
}

tool_is_ok() {
  local check_cmd="$1"
  # Safe here because TOOLS is hardcoded in this script.
  eval "$check_cmd" >/dev/null 2>&1
}

check_tools() {
  local item name check_cmd kind target

  MISSING_ITEMS=()
  MISSING_NAMES=()
  APT_PKGS=()
  NEED_ROOT=0

  for item in "${TOOLS[@]}"; do
    IFS='|' read -r name check_cmd kind target <<< "$item"
    if ! tool_is_ok "$check_cmd"; then
      MISSING_ITEMS+=("$item")
      MISSING_NAMES+=("$name")
      if [ "$kind" = "apt" ]; then
        APT_PKGS+=("$target")
        NEED_ROOT=1
      fi
    fi
  done

  if have docker && ! daemon_ok; then
    NEED_ROOT=1
  fi

  if have docker && [ "$(id -u)" -ne 0 ] && ! in_docker_group; then
    NEED_ROOT=1
  fi
}

print_status() {
  local item name check_cmd kind target status

  printf '\n  %-16s %s\n' "tool" "status"
  printf '  %-16s %s\n' "----" "------"
  for item in "${TOOLS[@]}"; do
    IFS='|' read -r name check_cmd kind target <<< "$item"
    if tool_is_ok "$check_cmd"; then
      status="ok"
    else
      status="MISSING"
    fi
    printf '  %-16s %s\n' "$name" "$status"
  done
}

# Plan & confirmation

plan() {
  PLAN_N=$((PLAN_N + 1))
  printf '  %2d. %s\n' "$PLAN_N" "$*"
}

build_plan() {
  local item name check_cmd kind target

  PLAN_N=0
  info ""
  info "Planned actions, in order:"

  if [ "${#APT_PKGS[@]}" -gt 0 ]; then
    plan "apt-get update"
    plan "apt-get install --no-install-recommends ${APT_PKGS[*]}"
  fi

  for item in "${MISSING_ITEMS[@]}"; do
    IFS='|' read -r name check_cmd kind target <<< "$item"
    case "$kind" in
      nvm) plan "install nvm (${NVM_VERSION}) and Node.js ${target} (satisfies engines.node)" ;;
      bun) plan "install bun into ~/.bun (no sudo)" ;;
    esac
  done

  if have docker || printf '%s\n' "${MISSING_NAMES[@]}" | grep -qx "docker"; then
    if ! daemon_ok; then
      plan "enable and start the Docker daemon"
    fi
    if [ "$(id -u)" -ne 0 ] && ! in_docker_group; then
      plan "add $(id -un) to the docker group (log out and back in to apply)"
    fi
  fi

  if [ "${#APT_PKGS[@]}" -gt 0 ]; then
    plan "clean temporary apt cache and lists"
  fi
}

confirm() {
  [ "$ASSUME_YES" -eq 1 ] && return 0
  [ -t 0 ] || die "no terminal to confirm on — rerun with --yes if you accept the plan"

  printf '\nPress Enter to install, Ctrl+C to abort: '
  IFS= read -r _ || {
    echo
    echo "Nothing was done."
    exit 130
  }
}

ensure_tmp() {
  if [ -z "$TMP_DIR" ]; then
    TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/nuxipro-setup.XXXXXX")"
    chmod 700 "$TMP_DIR"
  fi
}

# Installers

install_apt_packages() {
  [ "${#APT_PKGS[@]}" -eq 0 ] && return 0

  step "apt-get update"
  run_root apt-get update

  step "apt-get install --no-install-recommends ${APT_PKGS[*]}"
  run_root env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${APT_PKGS[@]}" \
    || die "apt-get install failed: ${APT_PKGS[*]}"

  cleanup_apt_cache
}

install_node_nvm() {
  local target_major="$1"
  node_ok && return 0

  step "installing nvm (${NVM_VERSION})"
  curl -fsSL "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" | bash \
    || die "nvm installation failed"

  load_nvm_if_present
  have nvm || die "nvm not available after installation"

  step "installing Node.js ${target_major} via nvm"
  nvm install "${target_major}"
  nvm alias default "${target_major}"
  nvm use "${target_major}"

  node_ok || die "Node.js still does not satisfy engines.node"
}

install_bun() {
  bun_ok && return 0

  ensure_tmp
  step "downloading the official Bun installer to a temp file"
  curl -fsSL --max-time 120 -o "$TMP_DIR/bun-install.sh" https://bun.sh/install \
    || die "cannot download https://bun.sh/install"

  if have sha256sum; then
    info "  installer sha256: $(sha256sum "$TMP_DIR/bun-install.sh" | cut -d' ' -f1)"
  fi

  step "running Bun installer (installs to ~/.bun, no sudo)"
  bash "$TMP_DIR/bun-install.sh" || die "Bun installer failed"

  export PATH="$HOME/.bun/bin:$PATH"
  have bun || die "bun not found in ~/.bun/bin"
  info "  ok bun $(bun -v 2>/dev/null || echo '?')"
}

install_missing_tools() {
  local item name check_cmd kind target

  # Batch all missing apt packages into a single update + install + cleanup pass.
  install_apt_packages

  # Handle non-apt tools one by one from the same centralized list.
  for item in "${MISSING_ITEMS[@]}"; do
    IFS='|' read -r name check_cmd kind target <<< "$item"
    case "$kind" in
      apt) ;; # Already installed in batch above.
      nvm) install_node_nvm "$target" ;;
      bun) install_bun ;;
      *)   die "unknown installer type '$kind' for tool '$name'" ;;
    esac
  done
}

ensure_docker() {
  have docker || return 0

  if have systemctl && [ -d /run/systemd/system ]; then
    step "systemctl enable --now docker"
    run_root systemctl enable --now docker || warn "could not start docker — start it manually"
  else
    warn "no systemd detected — start the Docker daemon with your init system"
  fi

  if [ "$(id -u)" -ne 0 ] && ! in_docker_group && have getent && getent group docker >/dev/null 2>&1; then
    step "usermod -aG docker $(id -un)"
    run_root usermod -aG docker "$(id -un)" || warn "could not add $(id -un) to the docker group"
    info "    log out and log back in for the group membership to apply"
  fi
}

# Main flow
main() {
  parse_args "$@"

  if ! have apt-get; then
    die "only apt-get (Debian/Ubuntu) is supported by this script"
  fi

  check_tools

  if [ "${#MISSING_ITEMS[@]}" -eq 0 ] && daemon_ok; then
    info "=== NuxiPro setup ==="
    print_status
    info ""
    info "Everything is already installed — nothing to do."
    info "Next: ./NuxiPro_CLI.sh (local) or ./NuxiPro_CLI.sh --prod"
    exit 0
  fi

  info "=== NuxiPro setup — plan (nothing modified yet) ==="
  print_status
  build_plan

  info ""
  info "Scope: tools listed in TOOLS, Docker service/group, apt cache cleanup."
  info "Never touches: .env files, containers, databases."

  if [ "$DRY_RUN" -eq 1 ]; then
    info ""
    info "--dry-run: nothing was modified."
    exit 0
  fi

  confirm

  if [ "$NEED_ROOT" -eq 1 ] && [ "$(id -u)" -ne 0 ]; then
    info "Requesting sudo (typed invisibly)..."
    sudo -v || die "sudo was refused — nothing was installed"
  fi

  STARTED=1
  info ""
  info "Installing..."

  install_missing_tools
  ensure_docker

  check_tools
  info ""
  info "=== Setup complete ==="
  print_status

  if [ "${#MISSING_NAMES[@]}" -gt 0 ]; then
    die "still missing: ${MISSING_NAMES[*]}"
  fi

  if have docker && ! daemon_ok; then
    die "docker daemon is not accessible — start it and log out/in if added to the docker group"
  fi

  info ""
  info "Next: log out and back in if the docker group was added, then run:"
  info "  ./NuxiPro_CLI.sh          local development"
  info "  ./NuxiPro_CLI.sh --prod   production deployment"
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  main "$@"
fi
