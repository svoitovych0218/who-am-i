# Issue 5: Guess Mechanic

## Feature Description

This slice implements the core win condition: after gathering clues through yes/no questions, a player submits a word guess. The backend performs a case-insensitive exact match against today's secret word. A correct guess marks the session as solved (recording `solved_at`) and increments the attempt counter. An incorrect guess increments attempts and leaves the session open. The frontend adds a dedicated guess input, separate from the question input, and shows immediate "Correct!" or "Wrong, try again" feedback after each submission.

## Architecture Decisions

- **Separate `/api/guess` endpoint**: keeping the guess route distinct from `/api/question` preserves the single-responsibility of each handler and makes the intent unambiguous on the client side.
- **Case-insensitive match via `.toLowerCase()`**: simple, no external dependency; the word is a single English word so locale-specific collation is not a concern.
- **Session created lazily on guess**: consistent with the question endpoint, a session is auto-created if none exists, allowing a player to guess on the first interaction with no questions asked.
- **400 on already-solved session**: idempotent read paths (GET) are safe to repeat, but a second solve attempt is a logical error — 400 signals this clearly without requiring the client to pre-check state.
- **Frontend state update without a round-trip**: on a correct guess the component updates `session.solved` locally (`setSession(prev => ({ ...prev, solved: true }))`), avoiding a redundant `GET /api/session` call while keeping the UI in sync.
- **Sticky footer with `game-bottom` wrapper**: both the guess form and the question form live inside a single sticky container so the entire controls area stays pinned to the bottom as the Q&A history grows, without duplicating `position: sticky` on each form.

## Stack / Technologies

| Layer | Technology |
|-------|-----------|
| Backend runtime | Node.js + Express 5 |
| Database | PostgreSQL via `pg` pool |
| Frontend | React 19 + Vite 8 |

## Key Files Changed or Created

| File | Change |
|------|--------|
| `backend/src/index.js` | Added `POST /api/guess` route handler with case-insensitive matching, solved-at recording, and 400 guard for already-solved sessions |
| `frontend/src/api.js` | Added `postGuess()` helper |
| `frontend/src/App.jsx` | Added `guessInput`, `guessLoading`, `guessFeedback` state; `handleGuess` handler; guess form rendered above the question form inside `.game-bottom` |
| `frontend/src/App.css` | Added `.game-bottom` sticky wrapper, `.guess-feedback`, `.guess-feedback--correct`, `.guess-feedback--wrong` styles; refactored `.game-form` to remove per-form sticky positioning |
