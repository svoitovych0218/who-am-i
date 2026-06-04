# Daily Word Game — Project Summary

## Concept
A Telegram Mini App where players guess a secret daily word by asking Yes/No questions answered by AI (Claude API). A daily leaderboard ranks players by fewest questions and fastest time.

---

## Game Rules
- One secret word per day, same for all players
- Players ask natural language questions ("Is it a living thing?")
- AI responds: **Yes**, **No**, or **Don't Know**
- Player submits a final guess via a dedicated input
- Score = attempts used + time to solve

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React (Telegram Mini App) |
| Telegram SDK | `@twa-dev/sdk` for user identity & theme |
| Backend | Node.js + Express (or Python + FastAPI) |
| Database | PostgreSQL (or SQLite for MVP) |
| AI | Anthropic API — Claude Haiku 4.5 |

---

## Architecture

```
Telegram Mini App (React)
    → POST /api/question  { question }
        → Anthropic API (system prompt cached)
    ← { answer: "Yes" | "No" | "Don't Know" }

    → POST /api/guess  { word }
    ← { correct: true/false }

    → GET /api/leaderboard
    ← [ { rank, name, attempts, time } ]
```

> ⚠️ API key lives on the backend only — never exposed to frontend.

---

## Database Schema

```sql
daily_words     (date PK, word)
game_sessions   (id, user_id, date, attempts, solved, started_at, solved_at)
questions       (id, session_id, question, answer, asked_at)
users           (telegram_id PK, username, display_name)
```

---

## Anthropic Integration

- Model: `claude-haiku-4-5-20251001` (cheapest, sufficient for Yes/No)
- Use **prompt caching** on the system prompt (same word all day → 90% cost reduction on cached tokens)
- Cap at ~20 questions per session server-side

```js
system: [{
  type: "text",
  text: `You are the referee of a word-guessing game.
The secret word is "${word}". Answer questions about it with only: Yes, No, or Don't Know.`,
  cache_control: { type: "ephemeral" }
}]
```

**Estimated cost:** ~$0.05–0.15 per 1,000 questions with caching on Haiku.

---

## Leaderboard Logic

Ranked by (daily, resets at midnight):
1. Solved (yes > no)
2. Attempts (fewer = better)
3. Time to solve (faster = better)

---

## Build Order (suggested)

1. [ ] Backend: daily word storage + `/api/question` + `/api/guess`
2. [ ] Anthropic integration with prompt caching
3. [ ] Frontend: question UI + attempt counter + guess input
4. [ ] Telegram user identity (via `initDataUnsafe.user`)
5. [ ] Session tracking in DB
6. [ ] Leaderboard endpoint + UI
7. [ ] Deploy (Railway / Fly.io / Vercel + Supabase)