# System setup — `scripts/setup.sh`

Installs the system tools NuxiPro needs. It is the file behind
`./NuxiPro_CLI.sh --setup` and behind the **System setup** entry of the
launcher menu: `NuxiPro_CLI.sh` stays the only entry point, this file is never
run directly by the user, and all auxiliary scripts live in `scripts/`.

The file is deliberately small (~130 lines, KISS): check, plan, confirm,
install, verify — nothing else. For how the launcher calls it (flags, menu,
gate), see [`NuxiPro_CLI.md`](./NuxiPro_CLI.md). This file is the maintenance
reference for the installer itself.

## Usage

```bash
./NuxiPro_CLI.sh --setup               plan, confirm, install
./NuxiPro_CLI.sh --setup --dry-run     print the plan, change nothing
./NuxiPro_CLI.sh --setup --yes         skip the confirmation (sudo still asked)
./NuxiPro_CLI.sh --setup --help        usage of this mode, exits 0
```

Every argument after `--setup` is forwarded, in any order (`--dry-run --setup`
works too); `--setup` itself is silently accepted, and `--setup` conflicts with
`--local`/`--prod` in the launcher. Any other option exits 1.

## What it installs, and why

| Tool | Why the production instance needs it |
| --- | --- |
| `docker` + Compose v2 plugin | runs the backend and Caddy containers |
| `docker` daemon running | the containers above must run |
| `node` (must satisfy `engines.node`) | Vite+ builds the frontend |
| `bun` | dependencies, scripts, database migrations |
| `openssl` | generates `BETTER_AUTH_SECRET` |
| `curl` | downloads Bun when it is missing |

`git` is **not** a setup tool: cloning the repository is assumed to be done
already.

The Node.js check lives in one function, `node_ok()`: a single `node -e`
expression accepting majors `22` (minor ≥ 18), `24` (minor ≥ 11) and `≥ 26` —
i.e. `^22.18.0 || ^24.11.0 || >=26.0.0`. Unlike the old version, the range is
**not** parsed from `app/web-frontend/package.json` anymore: when
`engines.node` changes, `node_ok()` **and** the launcher gate in
`NuxiPro_CLI.sh` must be updated by hand (see Maintenance notes).

## The flow

| Step | Functions | Writes anything? |
| --- | --- | --- |
| 1. Check | `parse_args`, package-manager detection, `check_tools` | no — read-only |
| 2. Plan | `build_plan` (numbered actions) + `print_status` (tool table) | no — read-only; `--dry-run` stops here |
| 3. Consent | `confirm`, then `sudo -v` only if `NEED_ROOT=1` | no — sudo comes **after** the plan was accepted |
| 4. Install + verify | `install_apt`, `install_bun`, `ensure_docker`, then `check_tools` + `print_status` again | yes — see the sovereignty table below |

`NEED_ROOT` is set only when a **system** tool is missing or the Docker daemon
is not accessible: a missing Bun alone never asks for sudo (it installs into
`~/.bun`, user space).

## Package managers

| PM | Behaviour |
| --- | --- |
| `apt-get` (Debian, Ubuntu) | **the only automated path today**: `apt-get update`, then `apt-get install -y --no-install-recommends` with `DEBIAN_FRONTEND=noninteractive`; distro packages `docker.io`, `docker-compose-v2`, `curl`, `openssl`, `nodejs` |
| `pacman` (Arch) | **not automated yet** — comes later. Today it falls through to the row below |
| anything else (`dnf`, `zypper`, `apk`, pacman, none) | **never touched**: the tool table is printed and it exits 1 listing the missing tools plus the manual-install instructions |

Detection is a single `command -v` probe: `apt-get` first (the only automated
path), `pacman` only so the error message can name it, else empty. No
distribution file is read, and `build_plan`/`install_apt` run only once
`PM=apt-get` has been confirmed. The message names apt explicitly:
*"apt (Debian/Ubuntu) only for now, pacman comes later"*.

### Node.js on apt (`install_node_apt`)

1. If the distro `nodejs` candidate (`apt-cache policy`) has a major ≥
   `NODE_MAJOR`, install it from the distribution.
2. Otherwise (or if the distro version still fails `node_ok`) add the **official
   NodeSource repository**: key downloaded to a temp file, checked with
   `gpg --show-keys`, dearmored into `/etc/apt/keyrings/nodesource.gpg`, one
   line in `/etc/apt/sources.list.d/nodesource.list`
   (`node_${NODE_MAJOR}.x`, `nodistro`, arch from `dpkg --print-architecture`),
   `apt-get update`.
3. Install the package **`nodejs`** (never `node`), then re-check with
   `node_ok()`; if it still fails, exit 1 with instructions.

`NODE_MAJOR` defaults to `22` and can be overridden through the environment
(`NODE_MAJOR=24 ./NuxiPro_CLI.sh --setup`).

## Security model

- No `curl | bash`, ever:
  - the Bun installer is downloaded to a temp file, its sha256 is printed, and
    only then is it executed with `bash` from that file;
  - the NodeSource key is downloaded to a temp file, must parse as a PGP
    public key (`gpg --show-keys`), and is dearmored before reaching `/etc/apt`.
- `sudo -v` runs only after the plan was confirmed (or with `--yes`) and only
  when `NEED_ROOT=1`.
- Errors print a message only, never a command line (it could contain a
  password).
- `Ctrl+C` exits 130: `Nothing was done.` before installation starts,
  "rerun `--setup`, every step is idempotent" after.
- The `EXIT` trap removes one path only: its own `mktemp -d` directory
  (mode 700). That is the only `rm -rf` in the file.

## What it writes — sovereignty

| Reads | Writes | Never touches |
| --- | --- | --- |
| `command -v` probes, package indexes, the network (official repositories only) | packages; at most one keyring + one list in `/etc/apt` (NodeSource, only when the distro `nodejs` is too old); the `docker` service; one group membership (`docker`); `~/.bun` | your `.env` files, git history, containers, databases, anything outside the paths above |

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | success, `--help`, `--dry-run`, or nothing to do |
| 1 | an unknown option, a failed check/install, no terminal to confirm on (rerun with `--yes`), or the package manager is not supported |
| 130 | `Ctrl+C` or confirmation refused — nothing was done |

## Maintenance notes

- The file is **sourceable**: `main` only runs when
  `BASH_SOURCE[0] = $0`. Unit tests therefore `source scripts/setup.sh` and
  call functions directly (`node_ok`, `build_plan`, `check_tools`, …) without
  executing anything; override `have()` / `daemon_ok()` to simulate a host.
- Adding a tool means touching five places together: the header comment and
  `usage()`, `check_tools` (adds to `MISSING`, sets `NEED_ROOT`), a
  `print_status` row, `build_plan` (the plan line), and the `install_*`
  function — then the verify step picks it up automatically through
  `check_tools`. The plan and the execution must stay in sync: every plan line
  describes exactly the command the `install_*` function will run.
- **`engines.node` drift**: `node_ok()` and the gate in `NuxiPro_CLI.sh` both
  hardcode the range. Changing `app/web-frontend/package.json` requires
  updating both expressions (they must stay identical).
- Keep it KISS: the ~130-line budget is what makes this file reviewable. New
  requirements should fit the check → plan → confirm → install → verify shape
  rather than add phases.
- Every step is idempotent: rerunning `--setup` after a failure continues
  where it stopped (checks before every install, the docker group membership
  tested before `usermod`, an existing NodeSource list reused as-is).

See also: [`NuxiPro_CLI.md`](./NuxiPro_CLI.md) — the launcher, its menu and
its prerequisite gate.
