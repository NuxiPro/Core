---
title: "System setup — `scripts/setup.sh`"
description: "Installs the system tools NuxiPro needs. It is the file behind ./NuxiProCLI.sh --setup and behind the System setup entry of the launcher menu: NuxiProCLI.sh…"
---

Installs the system tools NuxiPro needs. It is the file behind
`./NuxiPro_CLI.sh --setup` and behind the **System setup** entry of the
launcher menu: `NuxiPro_CLI.sh` stays the only entry point, this file is never
run directly by the user, and all auxiliary scripts live in `scripts/`.

The file is deliberately simple (KISS): check, plan, confirm, install, verify —
nothing else. For how the launcher calls it (flags, menu, gate), see
[`NuxiPro_CLI.md`](./NuxiPro_CLI.md). This file is the maintenance reference
for the installer itself.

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

Everything to install is declared in **two adjacent places** at the top of
`scripts/setup.sh`: the `TOOLS` array (one line per tool) and `DOCKER_PKGS`
(the Docker packages). Nothing else names a package.

| Tool | Why the production instance needs it |
| --- | --- |
| `docker` + Compose v2 plugin | runs the backend and Caddy containers |
| `docker` daemon running | the containers above must run |
| `node` (must satisfy `engines.node`) | Vite+ builds the frontend |
| `bun` | dependencies, scripts, database migrations |
| `openssl` | generates `BETTER_AUTH_SECRET` |
| `curl` | downloads the Bun and nvm installers when they are missing |
| `unzip` | **indispensable for Bun**: the official Bun installer extracts the Bun binary with `unzip` — without it, `install_bun` fails |

`git` is **not** a setup tool: cloning the repository is assumed to be done
already.

### Docker

Docker comes from Docker's **official apt repository** only, on **Debian only**
([docs.docker.com/engine/install](https://docs.docker.com/engine/install/)):
`docker-ce docker-ce-cli containerd.io docker-compose-plugin`, after removing
the conflicting distro packages (`docker.io`, `docker-compose-v2`, …) when any
is present, and reusing an existing `/etc/apt/sources.list.d/docker.sources`
as-is. The distro `docker.io`/`docker-compose-v2` pair is never installed, and
`docker-buildx-plugin` is skipped on purpose — this project never runs
`docker buildx`. A Docker that already works is left untouched: the Docker plan
lines only appear when `docker` or `docker compose` fails its check.

The plan lists the Docker steps in this order: add the repository (GPG key +
`docker.sources`, only when missing) → remove the conflicting packages that
are actually installed → `apt-get update` → install `DOCKER_PKGS` → clean the
apt cache → start the daemon and add the user to the `docker` group. The
execution does the same work but removes the conflicting packages **first**,
and `add_docker_repo()` also installs `ca-certificates`/`curl` — if you edit
one side, keep the other in sync: the plan is the contract shown to the user.

The Node.js check lives in one function, `node_ok()`: a single `node -e`
expression accepting majors `22` (minor ≥ 18), `24` (minor ≥ 11) and `≥ 26` —
i.e. `^22.18.0 || ^24.11.0 || >=26.0.0`. Unlike the old version, the range is
**not** parsed from `app/web-frontend/package.json` anymore: when
`engines.node` changes, `node_ok()` **and** the launcher gate in
`NuxiPro_CLI.sh` must be updated by hand (see Maintenance notes).

## The flow

| Step | Functions | Writes anything? |
| --- | --- | --- |
| 1. Check | `parse_args`, the `apt-get` probe, `check_tools` | no — read-only |
| 2. Plan | `build_plan` (numbered actions) + `print_status` (tool table) | no — read-only; `--dry-run` stops here |
| 3. Consent | `confirm`, then `sudo -v` only if `NEED_ROOT=1` | no — sudo comes **after** the plan was accepted |
| 4. Install + verify | `install_apt_packages`, `install_docker_engine` (`require_debian`, `add_docker_repo`), `install_node_nvm`, `install_bun`, `ensure_docker`, then `check_tools` + `print_status` again | yes — see the sovereignty table below |

`NEED_ROOT` is set only when a **system** tool is missing or the Docker daemon
is not accessible: a missing Bun alone never asks for sudo (it installs into
`~/.bun`, user space).

At the very end, if the user was just added to the `docker` group, the script
offers an interactive `newgrp docker` shell so the membership applies without
a relogin (declining changes nothing).

## Package managers

| PM | Behaviour |
| --- | --- |
| `apt-get` (Debian) | **the only automated path**: `apt-get update`, then `apt-get install -y --no-install-recommends` with `DEBIAN_FRONTEND=noninteractive`; distro packages `curl`, `openssl`, `unzip` — and, only when Docker is missing, Docker's official repository (key + `docker.sources`) then `docker-ce docker-ce-cli containerd.io docker-compose-plugin` |
| `pacman` (Arch) | **not automated yet** — `NuxiPro_CLI.sh` names it in its gate message and exits 1; `scripts/setup.sh` itself only tests `command -v apt-get` and dies with *"only Debian (apt-get) is supported by this script"* |
| anything else (`dnf`, `zypper`, `apk`, none) | **never touched**: it dies right after argument parsing with *"only Debian (apt-get) is supported by this script"* — no table, no plan, no install |

Detection is a single `command -v apt-get` probe in `main()`. No distribution
file is read to choose a package manager; `/etc/os-release` is read only by
`require_debian()`/`add_docker_repo()`, and only when a Docker install is
actually planned.

### Node.js via nvm (`install_node_nvm`)

1. `node_ok()` already passes → nothing to do.
2. Otherwise download the official nvm installer from a **pinned tag**
   (`NVM_VERSION`, currently `v0.40.6`) and run it; nvm lands in `~/.nvm`.
3. `nvm install ${NODE_MAJOR}`, `nvm alias default`, `nvm use`, then re-check
   with `node_ok()`; if it still fails, exit 1.

`NODE_MAJOR` defaults to **24** (so `engines.node` checks pass even when the
distro Node is too old) and can be overridden through the environment
(`NODE_MAJOR=22 ./NuxiPro_CLI.sh --setup`).

## Security model

- Installers never run straight from the network, with one exception:
  - the Bun installer is downloaded to a temp file, its sha256 is printed, and
    only then is it executed with `bash` from that file;
  - the Docker GPG key is downloaded to a temp file, must start as an
    ASCII-armored PGP public key, and only then reaches `/etc/apt/keyrings`;
  - **exception**: the nvm installer is piped to `bash` from its pinned tag
    (`curl -fsSL …/${NVM_VERSION}/install.sh | bash`) — the only `curl | bash`
    left in the file.
- `sudo -v` runs only after the plan was confirmed (or with `--yes`) and only
  when `NEED_ROOT=1`.
- Errors print a message only, never a command line (it could contain a
  password).
- `Ctrl+C` exits 130: `Nothing was done.` before installation starts,
  "rerun `--setup`, every step is idempotent" after.
- The `EXIT` trap removes one path only: its own `mktemp -d` directory
  (mode 700). The only other `rm -rf` in the file is the apt cache cleanup
  (`/var/lib/apt/lists/*`, run as root after an apt install).

## What it writes — sovereignty

| Reads | Writes | Never touches |
| --- | --- | --- |
| `command -v` probes, `/etc/os-release` (Debian only), package indexes, the network (Docker's official repo, raw.githubusercontent.com for nvm, bun.sh) | packages; when Docker is missing: one keyring + `/etc/apt/sources.list.d/docker.sources`; the `docker` service; one group membership (`docker`); `~/.nvm` + Node; `~/.bun` | your `.env` files, git history, containers, databases, anything outside the paths above |

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | success, `--help`, `--dry-run`, or nothing to do |
| 1 | an unknown option, a failed check/install, no terminal to confirm on (rerun with `--yes`), or the host is not Debian |
| 130 | `Ctrl+C` or confirmation refused — nothing was done (exception: during the final `newgrp docker` offer, `Ctrl+C` exits 0) |

## Maintenance notes

- The file is **sourceable**: `main` only runs when
  `BASH_SOURCE[0] = $0`. To test it, `source scripts/setup.sh` and call
  functions directly (`node_ok`, `build_plan`, `check_tools`, …) without
  executing anything; override `have()` / `daemon_ok()` to simulate a host.
- Adding a tool: one line in `TOOLS` (the status table picks it up by itself).
  A new **installer kind** also needs its `check_tools` branch (sets
  `NEED_ROOT`), its `build_plan` line, and its case in `install_missing_tools`
  — then the verify step picks it up automatically through `check_tools`. The
  plan and the execution must stay in sync: every plan line describes exactly
  the command the `install_*` function will run.
- Adding a Docker package: `DOCKER_PKGS` only (and `DOCKER_CONFLICT_PKGS` if a
  distro package starts conflicting with it).
- **`engines.node` drift**: `node_ok()` and the gate in `NuxiPro_CLI.sh` both
  hardcode the range. Changing `app/web-frontend/package.json` requires
  updating both expressions (they must stay identical).
- Keep it KISS: the check → plan → confirm → install → verify shape is what
  makes this file reviewable. New requirements should fit that shape rather
  than add phases.
- Every step is idempotent: rerunning `--setup` after a failure continues
  where it stopped (checks before every install, the docker group membership
  tested before `usermod`, an existing Docker `docker.sources` reused as-is,
  `install_docker_engine` run at most once per run).

See also: [`NuxiPro_CLI.md`](./NuxiPro_CLI.md) — the launcher, its menu and
its prerequisite gate.
