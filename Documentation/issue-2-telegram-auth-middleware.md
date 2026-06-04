# Issue 2 — Telegram Auth Middleware

## Feature description

Implements Telegram Mini App authentication for the "Who Am I?" app.

Every API request from the frontend must carry the raw `initData` string emitted by the Telegram client (`window.Telegram.WebApp.initData`). The backend validates the HMAC-SHA256 signature embedded in that string using the bot token, then upserts the authenticated user into the `users` table. Requests that are missing the header or contain a tampered payload are rejected with HTTP 401.

## Architecture decisions

### HMAC validation (backend)
The Telegram Mini App authentication scheme works as follows:
1. Parse the `initData` URL-encoded query string.
2. Extract and remove the `hash` field.
3. Sort the remaining fields alphabetically and join them as `key=value` pairs separated by `\n`.
4. Derive a secret key: `HMAC-SHA256("WebAppData", bot_token)`.
5. Compute `HMAC-SHA256(data_check_string, secret_key)` and compare to the extracted hash.

This logic lives in `backend/src/telegramAuth.js`, which also handles the DB upsert and attaches `req.telegramUser` for downstream route handlers.

### Middleware placement
`telegramAuth` is mounted with `app.use('/api', telegramAuth)` in `index.js`, so every current and future `/api/*` route is automatically protected without per-route boilerplate.

### DB migration on startup
`db.js` exposes `runMigrations()`, called once in the `start()` function before the HTTP server binds. The migration is idempotent (`CREATE TABLE IF NOT EXISTS`), so it is safe to run on every deployment.

### Bot token from environment
The bot token is read exclusively from `process.env.TELEGRAM_BOT_TOKEN`. It is never hardcoded; if the variable is absent, the middleware returns 500 rather than silently accepting requests.

### Frontend API helper
`frontend/src/api.js` exports `apiFetch`, a thin wrapper around `fetch` that reads `window.Telegram.WebApp.initData` and injects it as the `X-Telegram-Init-Data` header. Components import `apiFetch` instead of `fetch` directly to ensure the header is always present.

## Stack / technologies

| Layer | Technology |
|---|---|
| Runtime | Node.js + Express 5 |
| Crypto | Node built-in `crypto` module (HMAC-SHA256) |
| Database | PostgreSQL 16 via `pg` (Pool) |
| Frontend | React + Vite |
| Auth source | Telegram Mini App SDK (`window.Telegram.WebApp.initData`) |

## Key files changed or created

| File | Change |
|---|---|
| `backend/src/telegramAuth.js` | **New** — validation logic, DB upsert, Express middleware |
| `backend/src/db.js` | Added `runMigrations()` + `users` table DDL |
| `backend/src/index.js` | Import and mount `telegramAuth` on `/api`; call `runMigrations()` on startup; add `/api/me` route |
| `frontend/src/api.js` | **New** — `apiFetch` helper that injects `X-Telegram-Init-Data` header |

## Schema

```sql
CREATE TABLE IF NOT EXISTS users (
  telegram_id  BIGINT PRIMARY KEY,
  username     TEXT,
  display_name TEXT
);
```
