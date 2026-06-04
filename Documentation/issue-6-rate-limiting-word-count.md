# Issue 6: Rate Limiting + Question Validation

## Feature description

Two server-side constraints were added to the `/api/question` endpoint:

1. **30-question-per-hour sliding window rate limit** — a user who has asked 30 or more questions in the last 60 minutes receives a `429 Too Many Requests` with a `retryAfter` field (seconds until the oldest question in the window ages out).

2. **30-word maximum per question** — questions exceeding 30 words receive a `400 Bad Request`.

The frontend mirrors both constraints for immediate UX feedback:
- A live word-count indicator (`N/30 words`) turns red when the limit is exceeded and blocks submission.
- A "questions left this hour" counter is displayed below the ask form, initialised from the session load and decremented on each successful question.

## Architecture decisions

- **Sliding window via SQL**: The rate limit is implemented by counting rows in `questions` joined to `game_sessions` where `asked_at > NOW() - INTERVAL '1 hour'`. No Redis or in-memory state is required; the existing Postgres schema is sufficient.
- **`retryAfter` from oldest row**: When the limit is hit, `MIN(asked_at)` from the window is fetched in the same query, and `retryAfter` is computed as `3600 - elapsed_seconds`. This avoids a second round-trip.
- **`questionsRemaining` propagated via API**: Both `/api/session` (on load) and `/api/question` (on success) return `questionsRemaining` so the frontend counter stays accurate without a separate endpoint.
- **Client-side word count is pre-flight only**: The server always re-validates. The frontend check exists purely to give instant feedback before the network round-trip.

## Stack / technologies used

- **Backend**: Node.js + Express, PostgreSQL (`pg` pool)
- **Frontend**: React (Vite), CSS custom properties

## Key files changed

| File | Change |
|------|--------|
| `backend/src/index.js` | Added word-count check, rate-limit query, and `questionsRemaining` in `/api/session` and `/api/question` responses |
| `frontend/src/api.js` | `postQuestion` now detects `429` and attaches `retryAfter` to the thrown error |
| `frontend/src/App.jsx` | Added `questionsRemaining` state, live word-count helper, `question-meta` UI row, and rate-limit error messaging |
| `frontend/src/App.css` | Added `.question-meta`, `.word-count--over`, `.rate-limit--exhausted` styles |
