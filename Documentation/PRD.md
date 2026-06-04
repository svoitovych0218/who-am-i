# PRD: Daily Word Guessing Telegram Mini App

## Problem Statement

Players want a fun, daily word-guessing game they can play inside Telegram without switching apps. Existing word games (Wordle, etc.) offer no AI interaction — players are limited to rigid letter-based feedback. There is no way to ask natural questions and get intelligent responses, making the game feel static and impersonal.

## Solution

A Telegram Mini App where all players share one secret word per day. Players ask natural language Yes/No questions answered by Claude AI, then submit a final guess. A global daily leaderboard ranks players who solved the word by fewest questions asked and fastest time. Sessions persist — players can close the app and resume later. The word resets at midnight UTC every day.

## User Stories

1. As a player, I want to open the game directly inside Telegram, so that I don't need to leave the app or install anything.
2. As a player, I want to be identified automatically via my Telegram account, so that I don't need to register or log in manually.
3. As a player, I want to ask natural language Yes/No questions about the secret word, so that I can narrow down what it is through reasoning.
4. As a player, I want to receive a clear "Yes", "No", or "Don't Know" answer to each question, so that I can build up a mental picture of the word.
5. As a player, I want to see all my previous questions and answers when I re-open the app mid-session, so that I don't lose my progress.
6. As a player, I want to submit a final guess for the secret word, so that I can officially solve the puzzle and appear on the leaderboard.
7. As a player, I want my guess to be case-insensitive, so that I'm not penalised for capitalisation differences.
8. As a player, I want to see whether my guess was correct or incorrect immediately, so that I know whether I've solved the puzzle.
9. As a player, I want to see a global leaderboard of today's solved players ranked by attempts and time, so that I can compete with others.
10. As a player, I want to know that only players who correctly guessed the word appear on the leaderboard, so that the rankings feel fair and meaningful.
11. As a player, I want to know how many questions I've asked this hour, so that I can pace myself against the rate limit.
12. As a player, I want to be warned when I'm approaching the hourly question limit, so that I'm not surprised when I'm blocked.
13. As a player, I want a new secret word to be available every day at midnight UTC, so that there's always fresh content to play.
14. As a player, I want the secret word to be a common, recognisable English noun, so that the puzzle feels fair rather than obscure.
15. As a player, I want to be able to play from any Telegram client (mobile, desktop, web), so that I'm not restricted to one device.
16. As a returning player, I want to see my in-progress session restored when I reopen the app, so that I can continue exactly where I left off.
17. As a competitive player, I want the leaderboard to reset daily, so that everyone has an equal chance each day regardless of previous performance.
18. As a player, I want unsolved sessions to simply not appear on the leaderboard, so that the ranking only reflects successful solves.
19. As a player, I want my questions to have a maximum length enforced, so that the game remains focused on Yes/No questions rather than paragraphs.

## Implementation Decisions

### Architecture

- **Monorepo** with `frontend/` (React) and `backend/` (Node.js + Express) directories, plus a `docker-compose.yml` at the root.
- The Express backend serves the compiled React build from `dist/` as static files — one domain, no CORS complexity.
- Deployment is self-hosted on a VPS via Docker Compose: one backend container (Node.js + Express), one database container (PostgreSQL).

### Authentication

- Telegram passes a signed `initData` string to the Mini App on launch.
- The frontend forwards the raw `initData` to the backend with every authenticated request.
- The backend validates the HMAC-SHA256 signature using the Telegram bot token before trusting the `telegram_id`. Requests with invalid signatures are rejected with 401.

### Database Schema

```
users           (telegram_id PK, username, display_name)
daily_words     (date PK, word)
game_sessions   (id, user_id, date, attempts, solved, started_at, solved_at)
questions       (id, session_id, question, answer, asked_at)
```

### Daily Word Generation

- A scheduled cron job runs 2–3 hours before midnight UTC each day.
- The cron calls Claude with the instruction: "Pick a single common English noun that most adults would know, avoid proper nouns, avoid words longer than 10 characters."
- The cron retries up to 3 times on failure.
- If all retries fail, a fallback hardcoded wordlist is used to pick tomorrow's word.
- The generated word is inserted into `daily_words` for the next date.

### Claude API Integration

- Model: `claude-haiku-4-5-20251001`
- Prompt caching applied to the system prompt (same word all day → significant token cost reduction).
- Claude is instructed to return a structured JSON response: `{"answer": "Yes" | "No" | "Don't Know"}`.
- The system prompt format:
  ```
  You are the referee of a word-guessing game.
  The secret word is "{word}". Answer questions about it with only one of: Yes, No, or Don't Know.
  Respond in JSON format: {"answer": "Yes" | "No" | "Don't Know"}
  ```
- Claude answers all questions freely, including direct word guesses asked as questions — the leaderboard is only reachable via the `/api/guess` endpoint, so question-based cheating has no mechanical benefit.

### Rate Limiting

- Maximum 30 questions per user per hour, enforced server-side.
- Implementation: count rows in `questions` where `session_id` matches and `asked_at > NOW() - INTERVAL '1 hour'`.
- Requests exceeding the limit return a 429 with time-until-reset in the response.
- Client displays remaining questions in the current hour.

### Question Validation

- Questions are validated server-side to a maximum of 30 words.
- Questions exceeding this limit return a 400 error.
- Client enforces the same limit for UX feedback before submission.

### Guess Mechanic

- Players submit a guess via a dedicated input (separate from the question input).
- Backend performs case-insensitive exact string match against today's `daily_words.word`.
- A correct guess marks the session as `solved = true`, records `solved_at`, and increments `attempts`.
- An incorrect guess increments `attempts` but leaves the session open.

### Session Lifecycle

- On app load, the backend looks up the user's `game_session` for today's UTC date.
- If a session exists, it returns the full question/answer history so the frontend can restore state.
- If no session exists, a new one is created on the first question or guess attempt.
- Sessions are never explicitly closed by the player. At midnight UTC, any unsolved sessions simply stop accepting questions/guesses (they belong to the previous day's word).

### Leaderboard

- Global daily leaderboard, scoped to today's UTC date.
- Only sessions where `solved = true` are included.
- Ranked by: (1) `attempts` ascending, (2) `solved_at - started_at` ascending (time to solve).
- Leaderboard resets naturally each day because it queries by date.

### Timezone

- UTC throughout: DB timestamps, date keys, leaderboard queries, midnight reset.

### API Contracts

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/question` | POST | initData | Submit a question, returns `{answer}` |
| `/api/guess` | POST | initData | Submit a word guess, returns `{correct: bool}` |
| `/api/session` | GET | initData | Fetch today's session + question history |
| `/api/leaderboard` | GET | none | Fetch today's global leaderboard |

## Testing Decisions

### What makes a good test

Tests should assert external behavior — what the API returns given an input — not implementation details like which DB query ran or which Claude method was called. Integration tests against a real PostgreSQL instance are preferred over mocked DB tests, to catch schema/query divergence early.

### Modules to test

- **HMAC validation middleware**: valid signature passes, tampered signature returns 401, missing initData returns 401.
- **`/api/question` endpoint**: happy path returns structured answer; rate limit (31st question in an hour) returns 429; question exceeding 30 words returns 400; question for a solved session returns 400.
- **`/api/guess` endpoint**: correct guess (case-insensitive) marks session solved; incorrect guess increments attempts without solving; duplicate solve attempt returns 400.
- **`/api/session` endpoint**: returns full question history for existing session; returns empty session for new user.
- **`/api/leaderboard` endpoint**: only solved sessions appear; correct ranking order (attempts then time).
- **Daily word cron**: inserts a valid word for the next day; falls back to wordlist after 3 Claude failures.

### Testing approach

- Backend: integration tests (e.g., Supertest + a real Postgres test DB spun up via Docker).
- Frontend: no unit tests for MVP; rely on manual testing within Telegram's Mini App environment and desktop browser dev mode.

## Out of Scope

- Friends-only leaderboard (global only for launch)
- Per-user timezone support (UTC only)
- Push notifications for new daily word
- Difficulty tiers or themed daily words
- Fuzzy matching on guesses (exact match only)
- Admin UI for word management (cron + fallback wordlist only)
- Multiple languages (English only)
- Game history beyond the current day's session in the UI
- Explicit "give up" button (sessions simply expire at midnight)

## Further Notes

- The Anthropic API key must never be exposed to the frontend. All Claude calls go through the backend.
- The Telegram bot token is used only server-side for HMAC validation and must be treated as a secret.
- Prompt caching on the system prompt (same word all day) is expected to reduce Claude token costs by ~90% on cached reads.
- The estimated cost is $0.05–0.15 per 1,000 questions with caching on Haiku.
- A spending cap should be configured in the Anthropic console as a safeguard against runaway bugs.
- HTTPS is required by Telegram for Mini Apps — the VPS must have TLS termination configured (e.g., nginx reverse proxy with Let's Encrypt).
