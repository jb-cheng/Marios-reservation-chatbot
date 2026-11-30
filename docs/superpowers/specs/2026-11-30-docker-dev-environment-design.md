# Docker development environment

Date: 2026-11-30
Status: approved, implementing

## Why

`dev.sh` was the only way to start the app, and it failed differently in each
Windows shell. PowerShell shell-executes a `.sh` through the Git file association,
so `./dev.sh` returned immediately with no output and no servers. `bash dev.sh`
from PowerShell resolved to the WSL alias, and because `core.autocrlf=true` with
no `.gitattributes` checked the script out as CRLF, Linux bash read
`set -euo pipefail\r` and aborted with `: invalid option namepipefail`. Git Bash
tolerates the carriage return, which is why the same script worked there.

Three shells, three behaviours, one script. Containerising removes the shell from
the path entirely: `docker compose up` is the same command in PowerShell, Git Bash,
macOS and Linux.

## Decision

Two development services, and Docker replaces the host setup rather than sitting
alongside it. `dev.sh` is deleted.

The alternative was a single built image, with a Node stage running `vite build`
and FastAPI serving `frontend/dist` through `StaticFiles`. That was rejected
because the backend currently serves no static files and has no CORS middleware:
the single-origin guarantee comes entirely from Vite's proxy. Serving the built
pages from FastAPI means new routing code for six MPA entry points, and every
frontend edit costs an image rebuild instead of appearing on save.

## Layout

| Path | Role |
| --- | --- |
| `compose.yaml` | the two services, mounts, ports, env |
| `backend/Dockerfile` | `python:3.14-slim`, dependencies in `/opt/venv` |
| `frontend/Dockerfile` | `node:24-slim`, `npm ci` |
| `.dockerignore` | keeps `.env`, `.venv`, `node_modules`, `.git` out of the context |
| `.gitattributes` | `Dockerfile`, `*.sh`, `*.yaml`, `*.yml` forced to LF |

Image versions match the host, which runs Python 3.14.3 and Node 24.13.0, so the
container does not quietly test a different runtime than the one the code was
verified on.

### Images carry dependencies, not source

The api image installs `backend/requirements.txt` into `/opt/venv`. The web image
runs `npm ci`. Neither copies application code, so no layer can contain a key and
a source edit never needs a rebuild.

### The whole repo mounts at /app

Both services bind the repository root to `/app`, not their own subdirectory.
Two things require this:

- `backend/tests/conftest.py` and `frontend/tests/validation-parity.test.ts` both
  resolve `shared/validation-cases.json` from the repo root.
- `config.py` derives `REPO_ROOT` from `Path(__file__).resolve().parents[2]`, so
  the `backend/app/` layout has to survive into the container for the default
  `DATABASE_PATH` and `OUTBOX_DIR` to resolve where they do on the host.

`config.py` is therefore unchanged. The database and outbox land on the host files
that are already read by hand.

Anonymous volumes shadow `/app/backend/.venv` and `/app/frontend/node_modules`.
Without them the host's Windows binaries would appear inside the Linux containers.
Docker initialises a fresh anonymous volume from the image content at that path,
so the `npm ci` result survives the shadow.

### Networking

Vite proxies `/api` to `http://api:8000`, the compose service name. The browser
still talks to one origin, so no CORS configuration is introduced. Ports 5173 and
8000 publish to the host, which keeps the existing browser checks and
`/api/health` working unchanged.

`env_file` points at the root `.env` with `required: false`, so a clone with no
keys still starts on the deterministic provider.

The container environment is clean. The host's `NO_PROXY` contains `[::1]`, which
httpx parses as host `[` with port `:1]`, and `dev.sh` carried bracket-stripping
code to work around it. That trap does not reach the container, so the workaround
goes away with the script.

### Reload

Vite sets `watch: { usePolling: true }`. A Windows bind mount does not deliver
inotify events into the container, so without polling a save never reaches the
browser.

uvicorn stays without `--reload`. The reloader does not replace the worker on this
project, so backend edits need `docker compose restart api`.

## Commands

```bash
docker compose up
docker compose run --rm api python -m pytest
docker compose run --rm web npm run test:state
docker compose run --rm web npm run typecheck
docker compose run --rm api python -m pytest -m live   # costs real quota
```

## Risks to verify

- SQLite uses the default rollback journal, not WAL. File locking over a Docker
  Desktop bind mount is the one part of this that can fail outright. Verify by
  pushing a submission through the container and confirming the row lands in the
  host `reservations.db`, with `DATABASE_PATH` and `OUTBOX_DIR` pointed at a temp
  directory and `MAILGUN_API_KEY` empty so no real email is sent.
- Python 3.14 wheels may not exist for every dependency, and a slim image has no
  compiler to fall back on. Verify by building.

## Consequences

- README prerequisites shrink to Docker. The venv and `npm install` steps go away.
- AGENTS.md "Running and testing" carries the compose commands.
- The environment traps that were about the host shell and the host venv are
  removed or rewritten, because they no longer describe how the app runs.