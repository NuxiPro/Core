#!/usr/bin/env bash
# NuxiPro system setup — run only through the launcher:
#   ./NuxiPro_CLI.sh --setup [--dry-run] [--yes] [--help]
# Installs what NuxiPro needs, idempotently: docker + compose, node (engines.node),
# bun in ~/.bun, openssl, curl — never git. apt (Debian/Ubuntu) only for now,
# pacman comes later; any other package manager is reported, never touched.
# Exit: 0 ok/--dry-run/--help, 1 failure, 130 Ctrl+C/declined.
set -euo pipefail
NODE_MAJOR="${NODE_MAJOR:-22}"   # NodeSource major when the distro nodejs is too old
STARTED=0; TMP_DIR=""; PM=""; DRY_RUN=0; ASSUME_YES=0; MISSING=(); NEED_ROOT=0
info() { printf '%s\n' "$*"; }
step() { printf '  > %s\n' "$*"; }
die()  { echo "ERROR: $*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
run_root() { if [ "$(id -u)" -eq 0 ]; then "$@"; elif have sudo; then sudo "$@"; else die "needs root but neither root nor sudo is available"; fi; }

usage() { cat <<'EOF'
Usage: ./NuxiPro_CLI.sh --setup [--dry-run] [--yes] [--help]
Installs what NuxiPro needs with apt (Debian/Ubuntu) — pacman comes later: docker
+ docker compose, node (engines.node), bun in ~/.bun, openssl, curl; other
systems are reported with manual instructions and never touched.
  --dry-run  print what is missing and what would be installed, exit 0
  --yes      skip the confirmation (sudo is still requested if needed)
  --help     this help, exits 0
NuxiPro_CLI.sh is the only entry point: it forwards its arguments here.
EOF
}
trap '[ -z "$TMP_DIR" ] || rm -rf -- "$TMP_DIR"' EXIT; trap 'echo; if [ "$STARTED" -eq 0 ]; then echo "Nothing was done."; else echo "Interrupted — rerun --setup, every step is idempotent."; fi; exit 130' INT
node_ok() { have node && node -e 'const[m,n]=process.versions.node.split(".").map(Number);process.exit((m===22&&n>=18)||(m===24&&n>=11)||m>=26?0:1)' 2>/dev/null; }   # engines.node, keep in sync with app/web-frontend/package.json
bun_ok() { have bun || [ -x "${HOME:-/nonexistent}/.bun/bin/bun" ]; }
daemon_ok() { have docker && docker info >/dev/null 2>&1; }
in_docker_group() { have getent && getent group docker 2>/dev/null | grep -qw "$(id -un)"; }
check_tools() {
  MISSING=(); NEED_ROOT=0
  have docker || { MISSING+=(docker); NEED_ROOT=1; }; have docker && ! docker compose version >/dev/null 2>&1 && { MISSING+=("docker compose"); NEED_ROOT=1; }
  node_ok || { MISSING+=(node); NEED_ROOT=1; }; bun_ok || MISSING+=(bun)   # ~/.bun never needs sudo
  have openssl || { MISSING+=(openssl); NEED_ROOT=1; }; have curl || { MISSING+=(curl); NEED_ROOT=1; }; if have docker && ! daemon_ok; then NEED_ROOT=1; fi   # service/group need root
}
print_status() {
  printf '\n  %-15s %s\n' tool status
  printf '  %-15s %s\n' docker "$(have docker && echo ok || echo MISSING)"
  printf '  %-15s %s\n' "docker compose" "$(have docker && docker compose version >/dev/null 2>&1 && echo ok || echo MISSING)"
  printf '  %-15s %s\n' node "$(node_ok && echo ok || echo MISSING)"
  printf '  %-15s %s\n' bun "$(bun_ok && echo ok || echo MISSING)"
  printf '  %-15s %s\n' openssl "$(have openssl && echo ok || echo MISSING)"
  printf '  %-15s %s\n' curl "$(have curl && echo ok || echo MISSING)"
}
plan() { printf '  %2d. %s\n' "$((++PLAN_N))" "$*"; }
build_plan() {
  local pkgs=() p; PLAN_N=0; info ""; info "Planned actions, in order:"
  for p in curl openssl; do have "$p" || pkgs+=("$p"); done; have docker || pkgs+=(docker.io)
  if have docker && ! docker compose version >/dev/null 2>&1; then pkgs+=(docker-compose-v2); fi
  if [ ${#pkgs[@]} -gt 0 ]; then plan "apt-get update"; plan "apt-get install --no-install-recommends ${pkgs[*]}"; fi
  node_ok || plan "nodejs: distribution package when recent enough, otherwise the official NodeSource repository (node_${NODE_MAJOR}.x)"
  daemon_ok || plan "systemctl enable — start the Docker daemon now and at boot"; if [ "$(id -u)" -ne 0 ] && ! in_docker_group; then plan "add $(id -un) to the docker group — log out and back in to apply"; fi
  bun_ok || plan "bun in ~/.bun — official installer downloaded to a temp file (sha256 printed), run without sudo"
}
confirm() {
  [ "$ASSUME_YES" -eq 1 ] && return 0
  [ -t 0 ] || die "no terminal to confirm on — rerun with --yes if you accept the plan"
  printf '\nPress Enter to install, Ctrl+C to abort: '
  IFS= read -r _ || { echo; echo "Nothing was done."; exit 130; }
}
ensure_tmp() { [ -n "$TMP_DIR" ] || { TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/nuxipro-setup.XXXXXX")"; chmod 700 "$TMP_DIR"; }; }
install_bun() {
  ensure_tmp; step "downloading the official Bun installer to a temp file"
  curl -fsSL --max-time 120 -o "$TMP_DIR/bun-install.sh" https://bun.sh/install || die "cannot download https://bun.sh/install"
  info "  installer sha256: $(sha256sum "$TMP_DIR/bun-install.sh" | cut -d' ' -f1)"
  step "running it (installs to ~/.bun, no sudo)"; bash "$TMP_DIR/bun-install.sh" || die "the Bun installer failed"
  export PATH="$HOME/.bun/bin:$PATH"; have bun || die "bun not found in ~/.bun/bin"; info "  ok bun $(bun -v 2>/dev/null || echo '?')"
}
ensure_docker() {
  if have systemctl && [ -d /run/systemd/system ]; then step "systemctl enable --now docker"; run_root systemctl enable --now docker || info "  ! could not start docker — start it manually"; else info "  ! no systemd detected — start the Docker daemon with your init"; fi
  if [ "$(id -u)" -ne 0 ] && ! in_docker_group && have getent && getent group docker >/dev/null 2>&1; then step "usermod -aG docker $(id -un)"; run_root usermod -aG docker "$(id -un)" || info "  ! could not add $(id -un) to the docker group"; info "    log out and log back in for the group to apply"; fi
}
nodesource_apt() {   # official repo, only when the distribution nodejs is too old
  local list=/etc/apt/sources.list.d/nodesource.list; grep -q "node_${NODE_MAJOR}.x" "$list" 2>/dev/null && return 0
  have gpg || { step "apt-get install gnupg ca-certificates"; run_root env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends gnupg ca-certificates; }
  ensure_tmp; step "NodeSource repository: keyring + $list (node_${NODE_MAJOR}.x)"; curl -fsSL --max-time 60 -o "$TMP_DIR/ns.key" https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key || die "cannot download the NodeSource key"
  gpg --show-keys "$TMP_DIR/ns.key" >/dev/null 2>&1 || die "the NodeSource key is not a valid PGP public key"; gpg --dearmor < "$TMP_DIR/ns.key" > "$TMP_DIR/ns.gpg"
  run_root install -d -m 0755 /etc/apt/keyrings; run_root install -m 0644 "$TMP_DIR/ns.gpg" /etc/apt/keyrings/nodesource.gpg
  printf 'deb [arch=%s signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_%s.x nodistro main\n' "$(dpkg --print-architecture)" "$NODE_MAJOR" > "$TMP_DIR/nodesource.list"
  run_root install -m 0644 "$TMP_DIR/nodesource.list" "$list"; run_root apt-get update
}
install_node_apt() {
  local cand
  node_ok && return 0
  cand="$(apt-cache policy nodejs 2>/dev/null | awk '/Candidate:/{print $2; exit}')" || cand=""
  if [ -n "$cand" ] && [ "$cand" != "(none)" ] && [ "$(printf '%s' "$cand" | sed 's/^[^0-9]*//;s/\..*//')" -ge "$NODE_MAJOR" ] 2>/dev/null; then step "apt-get install nodejs (distribution package $cand)"; run_root env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends nodejs; fi
  if ! node_ok; then nodesource_apt; step "apt-get install nodejs (NodeSource ${NODE_MAJOR}.x)"; run_root env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends nodejs; fi
  node_ok || die "nodejs still does not satisfy engines.node (^22.18.0 || ^24.11.0 || >=26.0.0) — install Node.js manually, then rerun --setup"
}
install_apt() { local pkgs=() p
  for p in curl openssl; do have "$p" || pkgs+=("$p"); done
  have docker || pkgs+=(docker.io)
  if have docker && ! docker compose version >/dev/null 2>&1; then pkgs+=(docker-compose-v2); fi
  if [ ${#pkgs[@]} -gt 0 ] || ! node_ok; then step "apt-get update"; run_root apt-get update; fi
  if [ ${#pkgs[@]} -gt 0 ]; then step "apt-get install --no-install-recommends ${pkgs[*]}"; run_root env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${pkgs[@]}" || die "apt-get install failed: ${pkgs[*]}"; fi
  install_node_apt
}
parse_args() { local a
  for a in "$@"; do case "$a" in
    --setup) ;;   # forwarded by NuxiPro_CLI.sh, accepted silently
    --dry-run) DRY_RUN=1 ;; --yes) ASSUME_YES=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "ERROR: unknown option: $a (supported: --dry-run, --yes, --help)" >&2; exit 1 ;;
  esac; done
}
main() {
  parse_args "$@"; if have apt-get; then PM=apt-get; elif have pacman; then PM=pacman; else PM=""; fi; check_tools
  if [ ${#MISSING[@]} -eq 0 ] && daemon_ok; then info "=== NuxiPro setup ==="; print_status; info ""; info "Everything is already installed — nothing to do."; info "Next: ./NuxiPro_CLI.sh (local) or ./NuxiPro_CLI.sh --prod"; exit 0; fi
  if [ "$PM" != apt-get ]; then die "package manager '${PM:-none detected}' is not automated yet — apt (Debian/Ubuntu) only for now, pacman comes later; install these missing tools by hand, then rerun --setup: ${MISSING[*]}"; fi
  info "=== NuxiPro setup — plan (nothing modified yet) ==="; print_status; build_plan
  info ""; info "System-wide: packages, at most one keyring + one list in /etc/apt (NodeSource only if the distro nodejs is"
  info "too old), the docker service, one group membership; Bun to ~/.bun without sudo. Never: .env files, containers, databases."
  if [ "$DRY_RUN" -eq 1 ]; then info ""; info "--dry-run: nothing was modified."; exit 0; fi
  confirm
  if [ "$NEED_ROOT" -eq 1 ]; then info "Requesting sudo (typed invisibly)..."; sudo -v || die "sudo was refused — nothing was installed"; fi
  STARTED=1; info ""; info "Installing..."
  case "$PM" in apt-get) install_apt ;; esac
  bun_ok || install_bun; have docker && ensure_docker
  check_tools; info ""; info "=== Setup complete ==="; print_status
  if [ ${#MISSING[@]} -gt 0 ]; then die "still missing: ${MISSING[*]}"; fi
  if ! daemon_ok; then die "docker daemon is not accessible — start it (systemctl start docker) and log out/in if you were added to the docker group"; fi
  info ""; info "Next: log out and back in if the docker group was added, then run"
  info "  ./NuxiPro_CLI.sh          local development"; info "  ./NuxiPro_CLI.sh --prod   production deployment"
  exit 0
}
if [ "${BASH_SOURCE[0]}" = "$0" ]; then main "$@"; fi
