# Issue 1 — Project Scaffold

## Feature Description

Sets up the foundational monorepo structure for the "Who Am I" Telegram Mini App. This slice establishes:

- A `frontend/` directory with a React + Vite project (the Telegram Mini App UI)
- A `backend/` directory with a Node.js + Express API server
- A `docker-compose.yml` at the repo root that orchestrates the backend and a PostgreSQL database
- A multi-stage `Dockerfile` that builds the React app and embeds the output in the backend image so Express can serve it as static files
- A `GET /health` endpoint that confirms the server is running and the DB connection is live
- Environment-variable-based configuration via `.env` (no hardcoded credentials)
- A `README.md` documenting how to run the project locally

## Architecture Decisions

### Single-origin serving

The Express backend serves the compiled React build (`dist/`) as static files. This means the frontend and all API routes live on the same domain — no CORS configuration needed for local or production use. The Telegram Mini App launcher expects a single HTTPS URL, so this keeps deployment simpler.

### Multi-stage Dockerfile

```
Stage 1 (frontend-builder): node:22-alpine
  → npm ci && vite build  →  dist/

Stage 2 (production): node:22-alpine
  → npm ci --omit=dev
  → COPY backend source
  → COPY dist/ from stage 1
  → CMD node src/index.js
```

The builder stage is never shipped; only the lean production image is pushed. Build artefacts never hit the host filesystem.

### Express 5 wildcard route

Express 5 changed the wildcard syntax from `'*'` to `'/{*path}'`. The SPA catch-all route uses the new syntax to avoid a `PathError` at startup.

### Health check design

`GET /health` runs `SELECT 1` against the PostgreSQL pool on every request rather than caching the result. This gives a live signal of DB reachability at the cost of a trivial query — acceptable overhead for a health endpoint.

### docker-compose healthcheck

The `db` service has a `pg_isready` healthcheck and the `backend` service declares `depends_on: db: condition: service_healthy`. This prevents the Node process from starting before Postgres is ready to accept connections.

## Stack / Technologies Used

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8 |
| Backend | Node.js 22, Express 5 |
| Database | PostgreSQL 16 (via `pg` client) |
| Container orchestration | Docker Compose v2 |
| Config | `dotenv` |

## Key Files Changed or Created

| File | Purpose |
|---|---|
| `frontend/` | Vite-scaffolded React app (Telegram Mini App entrypoint) |
| `backend/src/index.js` | Express server: static file serving, `/health` endpoint, SPA fallback |
| `backend/src/db.js` | PostgreSQL connection pool (`pg.Pool`) + `checkConnection()` helper |
| `backend/package.json` | Added `start` and `dev` scripts; dependencies: `express`, `pg`, `dotenv` |
| `docker-compose.yml` | Orchestrates `backend` (built from `Dockerfile`) and `db` (postgres:16-alpine) |
| `Dockerfile` | Multi-stage build: React build in stage 1, production image in stage 2 |
| `.dockerignore` | Excludes `node_modules`, `dist`, `.env`, and tooling dirs from build context |
| `.env.example` | Template listing all required environment variables |
| `.env` | Local environment values (gitignored) |
| `.gitignore` | Ignores `node_modules/`, `dist/`, `.env`, OS files |
| `README.md` | Local dev and Docker Compose run instructions |
