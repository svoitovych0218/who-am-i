# Issue 3: Daily Word Storage

## Feature description

This slice introduces the `daily_words` table and the foundational service layer for retrieving the word of the day. It is the data foundation that the question-delivery and cron-scheduling slices depend on.

**What was built:**
- A `daily_words` database table (`date` as primary key, `word` as the stored value).
- A `getTodaysWord()` service function that returns the word for the current UTC date, or `null` if no word has been set for today.
- A seed script (`npm run seed`) for inserting a test word during development and testing.

**Why:** Future features (serving daily questions, automated word scheduling) need a stable, UTC-keyed word store. Using `DATE` as the primary key ensures exactly one word per calendar day and makes queries simple and unambiguous.

## Architecture decisions

- **Migration on startup**: The `daily_words` table is created by `runMigrations()` in `db.js`, which already runs before the HTTP server starts. This keeps all schema changes in one place with no external migration runner needed.
- **UTC date key via `toISOString().slice(0, 10)`**: JavaScript `Date` objects default to local time; calling `.toISOString()` forces UTC, eliminating any timezone leakage regardless of where the server runs.
- **`null` on missing word**: `getTodaysWord()` returns `null` rather than throwing so callers can branch on "no word today" without a try/catch.
- **Upsert in seed script**: The seed uses `ON CONFLICT (date) DO UPDATE` so re-running it is idempotent — safe for CI and local restarts.

## Stack / technologies used

| Layer | Technology |
|-------|------------|
| Database | PostgreSQL 16 (via Docker) |
| DB client | `pg` (node-postgres) |
| Runtime | Node.js 22 / CommonJS |
| Config | `dotenv` |

## Key files changed or created

| File | Change |
|------|--------|
| `backend/src/db.js` | Added `daily_words` table migration inside `runMigrations()` |
| `backend/src/dailyWords.js` | New — exports `getTodaysWord()` service function |
| `backend/src/seed.js` | New — dev/test seed script, invoked via `npm run seed` |
| `backend/package.json` | Added `"seed": "node src/seed.js"` script entry |
