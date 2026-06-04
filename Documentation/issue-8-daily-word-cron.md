# Issue 8: Daily Word Generation Cron

## Feature description

An automated cron job runs at 21:00 UTC every day to generate the following day's secret word and insert it into the `daily_words` table. This replaces the manual `seed.js` script that was used during development (Slice 3).

The job calls Claude with the prompt:
> "Pick a single common English noun that most adults would know. Avoid proper nouns. Avoid words longer than 10 characters. Respond with only the word, nothing else."

If Claude fails (network error, invalid response, etc.) the job retries up to 3 times with an exponential back-off (2 s, 4 s). After all retries are exhausted a word is chosen at random from a hardcoded 30-word fallback list. In all cases the resulting word is written to `daily_words` for tomorrow's UTC date.

The insertion is idempotent: if a row for tomorrow already exists the job logs a message and exits without touching the database. A `ON CONFLICT (date) DO NOTHING` guard on the `INSERT` provides a second layer of safety against race conditions.

## Architecture decisions

- **In-process scheduler** — `node-cron` runs inside the existing Express process rather than as a separate container or an OS-level cron. This keeps the deployment footprint minimal (single container) and is appropriate given the low volume (one job per day). A separate worker could be considered if the app scales.
- **21:00 UTC schedule** — The window `0 21 * * *` fires 3 hours before midnight UTC, giving enough lead time to populate tomorrow's word before any user's midnight rolls around.
- **Retry with back-off** — Attempt 1 fires immediately; if it fails, attempt 2 waits 2 s and attempt 3 waits 4 s. This avoids hammering the API on transient errors while keeping the total worst-case wait under 10 s.
- **Fallback wordlist** — 30 common, unambiguous English nouns ensure the game is never blocked by a Claude outage. Words are drawn randomly so the same fallback word is not always reused.
- **Word validation** — The Claude response is lowercased and checked against `/^[a-z]{1,10}$/` before being accepted. Any response containing spaces, punctuation, or digits is rejected and triggers a retry, preventing bad data from entering the database.
- **`generate-word` npm script** — A one-liner script in `package.json` allows operators to trigger word generation manually without modifying code (useful for backfilling missing dates or testing in staging).

## Stack / technologies used

- **Backend**: Node.js (CommonJS), `node-cron` ^4.2.1
- **Anthropic API**: `@anthropic-ai/sdk` 0.100.1, `claude-haiku-4-5-20251001`
- **Database**: PostgreSQL via `pg`, `daily_words` table (date PK, word)

## Key files changed or created

| File | Change |
|------|--------|
| `backend/src/wordCron.js` | New module — Claude call, retry loop, fallback wordlist, cron scheduling |
| `backend/src/index.js` | Added `scheduleDailyWordCron()` call inside `start()` |
| `backend/package.json` | Added `node-cron` dependency and `generate-word` script |
| `backend/package-lock.json` | Lockfile updated for `node-cron` |
