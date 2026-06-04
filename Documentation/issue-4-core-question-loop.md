# Issue 4: Core Question Loop

## Feature Description

This slice implements the end-to-end game loop: a player asks a yes/no question, Claude answers with "Yes", "No", or "Don't Know", the exchange is persisted, and the session is fully restorable when the app is reopened. It introduces the database schema for tracking game sessions and questions, the backend endpoints that orchestrate Claude calls and storage, and a new frontend UI that replaces the default Vite scaffold.

## Architecture Decisions

- **Session-per-day model**: a single `game_sessions` row per `(user_id, date)` keeps the game scoped to UTC days, consistent with the `daily_words` table design.
- **Session created lazily**: the row is inserted on the first `POST /api/question` rather than on app load. `GET /api/session` returns `{ session: null, questions: [] }` for a new user, so the frontend can distinguish "no session yet" from "session with zero questions".
- **Structured JSON from Claude**: the system prompt instructs Claude to respond only in `{"answer": "Yes" | "No" | "Don't Know"}`. The backend parses `JSON.parse()` and validates the `answer` field against the allowed set — no regex fallback, malformed responses surface as 500.
- **Solved-session guard**: `POST /api/question` checks `session.solved` and returns 400 before touching Claude if the session is already complete.
- **Frontend state restoration**: on mount, `GET /api/session` is called and the returned question history is rendered directly, so re-opening the app shows everything the player has already asked.

## Stack / Technologies

| Layer | Technology |
|-------|-----------|
| Backend runtime | Node.js + Express 5 |
| Claude integration | `@anthropic-ai/sdk` (Haiku model `claude-haiku-4-5-20251001`) |
| Database | PostgreSQL via `pg` pool |
| Frontend | React 19 + Vite 8 |

## Key Files Changed or Created

| File | Change |
|------|--------|
| `backend/src/db.js` | Added `game_sessions` and `questions` table migrations |
| `backend/src/claudeQuestion.js` | **New** — Anthropic SDK wrapper; calls Haiku, parses JSON, validates answer enum |
| `backend/src/index.js` | Added `GET /api/session` and `POST /api/question` route handlers |
| `backend/package.json` | Added `@anthropic-ai/sdk` dependency |
| `frontend/src/api.js` | Added `fetchSession()` and `postQuestion()` helpers |
| `frontend/src/App.jsx` | **Replaced** scaffold with game UI: question input, Q&A history list, session restore on load |
| `frontend/src/App.css` | **Replaced** scaffold styles with game-specific layout and answer-colour classes |
