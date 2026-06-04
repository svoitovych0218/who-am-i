# Issue 9: Leaderboard

## Feature Description

A global daily leaderboard that ranks players who solved the word of the day. Entries are ordered by fewest attempts first, then by fastest solve time. The leaderboard resets automatically each UTC day because it filters on today's date. No authentication is required to view it.

## Architecture Decisions

### Unauthenticated endpoint placement

Express middleware is applied with `app.use('/api', telegramAuth)`, which gates every route registered after that line. The `/api/leaderboard` route is registered **before** that middleware so unauthenticated requests pass through without an auth check. All other `/api` routes remain protected.

### Window function for ranking

`ROW_NUMBER() OVER (ORDER BY attempts ASC, (solved_at - started_at) ASC)` computes rank in a single query without a separate numbering step. This keeps the response ordering and rank values consistent by construction.

### Time-to-solve unit

`solved_at - started_at` is an interval; `EXTRACT(EPOCH FROM ...)::INT` converts it to integer seconds. The frontend formats this as `m:ss` for display.

### Frontend tab navigation

A tab strip (Game / Leaderboard) was added inside the header. The `Leaderboard` component is a self-contained React component that fetches on mount and renders a table. It does not require Telegram `initData`, so `fetch` is called directly (not through `apiFetch`).

## Stack / Technologies

- **Backend**: Node.js, Express, PostgreSQL (`pg` pool, window function)
- **Frontend**: React (component + `useState`/`useEffect`), Vite
- **Styling**: CSS with CSS nesting; gold/silver/bronze highlight for top-3 rows

## Key Files Changed or Created

| File | Change |
|------|--------|
| `backend/src/index.js` | Added `GET /api/leaderboard` before the auth middleware |
| `frontend/src/api.js` | Added `fetchLeaderboard()` using plain `fetch` (no auth header) |
| `frontend/src/App.jsx` | Added `Leaderboard` component, `formatTime` helper, tab nav, view toggle state |
| `frontend/src/App.css` | Added styles for tabs, leaderboard table, and top-3 row colours |
