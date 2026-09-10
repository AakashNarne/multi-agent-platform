# Self-hosting

The platform runs as native services. There are no containers: PostgreSQL,
Redis and Ollama are OS services, and the backend is a Python process managed by
systemd (Linux) or launchd (macOS).

This document covers a server deployment. For a developer machine, run
`scripts/install.sh` and stop reading here — everything below is about running
the stack unattended and exposed.

## 1. Prerequisites

| Component | Version | Notes |
|---|---|---|
| PostgreSQL | 17 | With the `pgvector` extension ≥ 0.5.0 (HNSW support) |
| Redis | 7 or newer | |
| Python | 3.11+ | |
| Node.js + pnpm | Node 20+ | Only if you serve the two Next.js apps from this host |
| Ollama | optional | Omit if every agent uses a hosted provider |

`pgvector` must be built against the same PostgreSQL major version the server
runs. Its Homebrew formula and most distro packages declare the supported
versions as build dependencies, so this is not something you can retarget with
`PATH` — install the `pgvector` package that matches your PostgreSQL package.

## 2. Service account

Run the backend as a dedicated unprivileged user that owns nothing but its own
data. This replaces the container's non-root UID and dropped capabilities.

```bash
sudo useradd --system --home /var/lib/agent-platform --shell /usr/sbin/nologin agentplatform
sudo install -d -o agentplatform -g agentplatform -m 0750 /var/lib/agent-platform
sudo install -d -o agentplatform -g agentplatform -m 0750 /var/lib/agent-platform/workspace
sudo install -d -o agentplatform -g agentplatform -m 0750 /opt/agent-platform
```

Set `WORKSPACE_DIR=/var/lib/agent-platform/workspace` in the environment file.
This is the jail for `python_exec`, `file_read`, `file_write` and `sql_query`;
it must not contain anything you would mind an agent reading, and it must not be
a path the service account can escape by symlink — `file_write` rejects symlink
targets, but the directory itself should live outside any tree the account owns
for other reasons.

The `python_exec` sandbox is a `sys.addaudithook` prelude in a subprocess. It
blocks file opens outside the workspace and cannot be removed once registered,
but a C extension or `ctypes` can still bypass it. If untrusted users can author
agents on this install, put the whole backend inside firejail, bubblewrap or
gVisor — the audit hook is defence in depth, not isolation.

## 3. Database

```bash
sudo -u postgres createuser --pwprompt platform
sudo -u postgres createdb -O platform platform
sudo -u postgres psql -d platform -f infra/postgres/init/01_extensions.sql
sudo -u platform psql -d platform -f infra/postgres/init/02_schema.sql
cd backend && alembic upgrade head
```

The order matters. `01_extensions.sql` needs superuser because `vector` is not a
trusted extension. `02_schema.sql` must run **as the application role**, and it
must run at all: `backend/alembic/env.py` deliberately excludes the six tables it
creates from autogenerate, so `alembic upgrade head` alone leaves you with a
database that has no `agents` table and an application that looks broken.

`scripts/bootstrap-local.sh` does all four steps idempotently and is safe to
reuse here with `DB_HOST` / `DB_USER` / `DB_PASSWORD` overridden.

Bind PostgreSQL and Redis to loopback (`listen_addresses = 'localhost'`,
`bind 127.0.0.1` respectively) unless they are on a separate host, in which case
put them on a private network and require TLS. Nothing in the stack expects to
reach them over the public internet.

## 4. Backend service

`/etc/systemd/system/agent-platform.service`:

```ini
[Unit]
Description=Agent Platform backend
After=network-online.target postgresql.service redis-server.service
Wants=network-online.target

[Service]
Type=exec
User=agentplatform
Group=agentplatform
WorkingDirectory=/opt/agent-platform/backend
EnvironmentFile=/etc/agent-platform/env
ExecStart=/opt/agent-platform/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
Restart=always
RestartSec=5

# Resource ceilings — the equivalent of the old compose `deploy.resources.limits`.
CPUQuota=100%
MemoryMax=2G
TasksMax=512

# Filesystem and privilege confinement.
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
RestrictRealtime=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
LockPersonality=true
ReadWritePaths=/var/lib/agent-platform

[Install]
WantedBy=multi-user.target
```

`--host 127.0.0.1` is deliberate: the backend is never exposed directly, only
through the reverse proxy in the next section.

Give Ollama its own limits if it runs on the same host — it is by far the
largest consumer:

```ini
# /etc/systemd/system/ollama.service.d/limits.conf
[Service]
CPUQuota=200%
MemoryMax=8G
```

On macOS, use a launchd plist in `/Library/LaunchDaemons` with
`RunAtLoad`, `KeepAlive` and a `UserName` key. launchd has no equivalent of the
systemd confinement directives; on macOS, treat the reverse proxy and the
unprivileged account as the security boundary.

## 5. Reverse proxy

nginx terminates TLS, enforces edge rate limits, and hides the metrics
endpoint. The upstreams are loopback ports rather than container names.

```nginx
limit_req_zone $binary_remote_addr zone=api_default:10m rate=60r/m;
limit_req_zone $binary_remote_addr zone=api_billing:10m rate=10r/m;
limit_req_zone $binary_remote_addr zone=api_admin:10m   rate=30r/m;
limit_req_status 429;   # match the app's error shape, not nginx's default 503

upstream backend    { server 127.0.0.1:8000; }
upstream frontend   { server 127.0.0.1:3000; }
upstream storefront { server 127.0.0.1:3001; }

server {
    listen 443 ssl http2;
    server_name example.com;

    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;

    # Prometheus metrics are internal-only.
    location = /api/v1/metrics { deny all; return 403; }

    location /api/v1/billing/payment-intent { limit_req zone=api_billing burst=3 nodelay; proxy_pass http://backend; include proxy_params; }
    location /api/v1/licenses/validate      { limit_req zone=api_billing burst=3 nodelay; proxy_pass http://backend; include proxy_params; }
    location /api/v1/admin/                 { limit_req zone=api_admin   burst=5 nodelay; proxy_pass http://backend; include proxy_params; }

    location /api/ {
        limit_req zone=api_default burst=20 nodelay;
        proxy_pass http://backend;
        include proxy_params;
        # Workflow run streaming is a WebSocket.
        proxy_http_version 1.1;
        proxy_set_header Upgrade    $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    location /store/ { proxy_pass http://storefront/; include proxy_params; }
    location /       { proxy_pass http://frontend;    include proxy_params; }
}
```

`proxy_params` should set `Host`, `X-Real-IP`, `X-Forwarded-For` and
`X-Forwarded-Proto`. These limits sit in front of the backend's own `slowapi`
limits; both apply.

Redirect port 80 to 443 and get certificates with certbot. Do not serve the
backend on port 80 in the clear — `API_KEY` travels in an `Authorization`
header on every request.

## 6. Configuration

Put the environment file at `/etc/agent-platform/env`, owned by root, mode
`0640`, group-readable by `agentplatform`. It holds the database password, the
API key and any provider keys, so it should never be world-readable and never
committed. Start from `.env.example`.

The values that change from the development defaults:

```
ENVIRONMENT=production
LOG_LEVEL=INFO
API_KEY=<long random token>
DATABASE_URL=postgresql+asyncpg://platform:<password>@localhost:5432/platform
DATABASE_URL_SYNC=postgresql+psycopg://platform:<password>@localhost:5432/platform
REDIS_URL=redis://localhost:6379/0
WORKSPACE_DIR=/var/lib/agent-platform/workspace
CORS_ALLOW_ORIGINS=https://example.com
EMBEDDING_STUB=false
```

`ENVIRONMENT=production` switches structlog to JSON output. `EMBEDDING_STUB=false`
loads the real sentence-transformers model, which is what agent memory needs;
leaving it `true` silently gives you a memory store that never matches anything.

## 7. Frontend and storefront

Both are standard Next.js 14 apps. Build once, run under their own systemd
units bound to loopback:

```bash
cd frontend   && pnpm install --frozen-lockfile && pnpm build && pnpm start -p 3000
cd storefront && pnpm install --frozen-lockfile && pnpm build && pnpm start -p 3001
```

The storefront is normally deployed to Vercel instead, with `storefront/` as the
project root; in that case only the frontend and backend live on this host.

## 8. Backups

`pg_dump` the `platform` database on a schedule. It holds agents, workflows,
runs, messages, the pgvector memory store, and the business tables (licenses,
listings, orders, payouts) — everything except the workspace directory, which
should be backed up separately if agents write anything you care about keeping.
Redis holds only ephemeral scratchpad state and needs no backup.

## 9. Upgrading

```bash
git pull
cd backend && uv sync && alembic upgrade head
sudo systemctl restart agent-platform
```

Migrations are forward-only. Take a `pg_dump` before upgrading across a release
that adds a migration.
