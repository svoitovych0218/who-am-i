# Issue 10: Production Docker Config

## Feature Description

Finalizes the production Docker Compose configuration for VPS deployment. The stack is composed of three services — `backend`, `postgres`, and `nginx` — that together provide a fully operational, TLS-terminated application accessible at a public domain. All secrets are injected via environment variables; no credentials appear in any config file. The backend runs database migrations automatically on startup before accepting traffic.

## Architecture Decisions

### Three-service composition

The issue explicitly required `backend`, `postgres`, and `nginx` as named services. The prior `docker-compose.yml` had `backend` and a service named `db`; that was renamed to `postgres` for clarity and to match the acceptance criteria. `nginx` is the only service that exposes ports to the host (80 and 443); the backend container is internal-only.

### nginx as TLS terminator

nginx is responsible for:
- Terminating TLS on port 443
- Redirecting HTTP (port 80) to HTTPS
- Reverse-proxying all traffic to `backend:3000`
- Serving the Let's Encrypt ACME challenge at `/.well-known/acme-challenge/` for certificate issuance and renewal

The official `nginx:alpine` image's template feature (`/etc/nginx/templates/*.template`) is used to substitute the `DOMAIN` environment variable into the nginx config at container startup via `envsubst`. `NGINX_ENVSUBST_TEMPLATE_VARS=DOMAIN` is set to restrict substitution to only that variable, preventing nginx's own `$host`, `$scheme`, etc. from being mangled.

### Certbot standalone for certificate acquisition

Certificates are obtained using the `certbot/certbot` Docker image in standalone mode (no separate certbot service in `docker-compose.yml`). This avoids the chicken-and-egg problem where nginx refuses to start without a certificate, and keeps the compose file simple. The certificate directory is a host bind mount (`./certbot/conf`) rather than a named volume, so the operator can inspect and back up certificates without extra Docker commands.

### Postgres data persistence

PostgreSQL data uses a named Docker volume (`postgres_data`) as specified in the acceptance criteria. Named volumes survive `docker compose down` and are managed by Docker rather than the host filesystem, which is appropriate for database state.

### Migrations on startup

The `backend` already calls `runMigrations()` inside its `start()` function before `app.listen()`, satisfying the "run migrations before accepting traffic" requirement with no changes to the application code. The `depends_on: postgres: condition: service_healthy` ensures the database is ready when the backend starts.

### No hardcoded secrets

`DB_PASSWORD` in the `postgres` service has no default value — if the variable is unset, Compose will error rather than silently use a weak default. `ANTHROPIC_API_KEY` and `TELEGRAM_BOT_TOKEN` are loaded from the `env_file` only.

## Stack / Technologies

| Layer | Technology |
|-------|-----------|
| Reverse proxy / TLS | nginx:alpine with envsubst template |
| TLS certificates | Let's Encrypt via certbot/certbot Docker image |
| Backend runtime | Node.js 22 / Express (existing) |
| Database | PostgreSQL 16 Alpine (existing) |
| Container orchestration | Docker Compose v2 |

## Key Files Changed or Created

| File | Change |
|------|--------|
| `docker-compose.yml` | Renamed `db` → `postgres`; removed backend port exposure; added `nginx` service with TLS volume mounts; removed `postgres_data` default for `DB_PASSWORD` |
| `nginx/templates/default.conf.template` | New — nginx server blocks for HTTP→HTTPS redirect, ACME challenge path, and HTTPS reverse proxy with TLS settings |
| `.env.example` | Added `DOMAIN` variable; updated `DB_HOST` to `postgres`; removed default for `DB_PASSWORD` |
| `.gitignore` | Added `certbot/conf/` and `certbot/www/` to prevent certificates from being committed |
| `README.md` | Added "Production Deployment (VPS)" section with step-by-step instructions; updated project structure tree |
