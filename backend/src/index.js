require('dotenv').config();

const express = require('express');
const path = require('path');
const { pool, checkConnection, runMigrations } = require('./db');
const { telegramAuth } = require('./telegramAuth');
const { getTodaysWord } = require('./dailyWords');
const { askClaude } = require('./claudeQuestion');
const { scheduleDailyWordCron } = require('./wordCron');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

app.get('/health', async (req, res) => {
  try {
    await checkConnection();
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'disconnected', error: err.message });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const { rows } = await pool.query(
    `SELECT
       ROW_NUMBER() OVER (ORDER BY gs.attempts ASC, (gs.solved_at - gs.started_at) ASC) AS rank,
       u.display_name,
       gs.attempts,
       EXTRACT(EPOCH FROM (gs.solved_at - gs.started_at))::INT AS time_to_solve
     FROM game_sessions gs
     JOIN users u ON gs.user_id = u.telegram_id
     WHERE gs.solved = true AND gs.date = $1
     ORDER BY gs.attempts ASC, (gs.solved_at - gs.started_at) ASC`,
    [today]
  );
  res.json({ leaderboard: rows });
});

// All /api routes require valid Telegram initData
app.use('/api', telegramAuth);

app.get('/api/me', (req, res) => {
  res.json({ user: req.telegramUser });
});

app.get('/api/session', async (req, res) => {
  const userId = req.telegramUser.id;
  const today = new Date().toISOString().slice(0, 10);

  const [sessionResult, rateResult] = await Promise.all([
    pool.query('SELECT * FROM game_sessions WHERE user_id = $1 AND date = $2', [userId, today]),
    pool.query(
      `SELECT COUNT(*) AS count FROM questions q
       JOIN game_sessions gs ON q.session_id = gs.id
       WHERE gs.user_id = $1 AND q.asked_at > NOW() - INTERVAL '1 hour'`,
      [userId]
    ),
  ]);

  const questionsRemaining = Math.max(0, 30 - parseInt(rateResult.rows[0].count, 10));

  if (sessionResult.rows.length === 0) {
    return res.json({ session: null, questions: [], questionsRemaining });
  }

  const session = sessionResult.rows[0];
  const { rows: questionRows } = await pool.query(
    'SELECT question, answer, asked_at FROM questions WHERE session_id = $1 ORDER BY asked_at ASC',
    [session.id]
  );

  res.json({ session, questions: questionRows, questionsRemaining });
});

app.post('/api/question', async (req, res) => {
  const userId = req.telegramUser.id;
  const { question } = req.body;

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'question is required' });
  }

  const wordCount = question.trim().split(/\s+/).length;
  if (wordCount > 30) {
    return res.status(400).json({ error: 'Question must be 30 words or fewer' });
  }

  const { rows: rateRows } = await pool.query(
    `SELECT COUNT(*) AS count, MIN(q.asked_at) AS oldest
     FROM questions q
     JOIN game_sessions gs ON q.session_id = gs.id
     WHERE gs.user_id = $1 AND q.asked_at > NOW() - INTERVAL '1 hour'`,
    [userId]
  );
  const questionCount = parseInt(rateRows[0].count, 10);
  if (questionCount >= 30) {
    const oldestAskedAt = new Date(rateRows[0].oldest);
    const retryAfter = Math.ceil(3600 - (Date.now() - oldestAskedAt.getTime()) / 1000);
    return res.status(429).json({ error: 'Rate limit exceeded', retryAfter });
  }

  const today = new Date().toISOString().slice(0, 10);

  const word = await getTodaysWord();
  if (!word) {
    return res.status(503).json({ error: 'No word available for today' });
  }

  const { rows: sessionRows } = await pool.query(
    'SELECT * FROM game_sessions WHERE user_id = $1 AND date = $2',
    [userId, today]
  );

  let session;
  if (sessionRows.length === 0) {
    const { rows } = await pool.query(
      'INSERT INTO game_sessions (user_id, date) VALUES ($1, $2) RETURNING *',
      [userId, today]
    );
    session = rows[0];
  } else {
    session = sessionRows[0];
  }

  if (session.solved) {
    return res.status(400).json({ error: 'Session already solved' });
  }

  let answer;
  try {
    answer = await askClaude(word, question.trim());
  } catch (err) {
    console.error('Claude error:', err.message);
    return res.status(500).json({ error: 'Failed to get answer from Claude' });
  }

  await pool.query(
    'INSERT INTO questions (session_id, question, answer) VALUES ($1, $2, $3)',
    [session.id, question.trim(), answer]
  );

  await pool.query(
    'UPDATE game_sessions SET attempts = attempts + 1 WHERE id = $1',
    [session.id]
  );

  res.json({ answer, questionsRemaining: 30 - questionCount - 1 });
});

app.post('/api/guess', async (req, res) => {
  const userId = req.telegramUser.id;
  const { guess } = req.body;

  if (!guess || typeof guess !== 'string' || !guess.trim()) {
    return res.status(400).json({ error: 'guess is required' });
  }

  const today = new Date().toISOString().slice(0, 10);
  const word = await getTodaysWord();

  if (!word) {
    return res.status(503).json({ error: 'No word available for today' });
  }

  const { rows: sessionRows } = await pool.query(
    'SELECT * FROM game_sessions WHERE user_id = $1 AND date = $2',
    [userId, today]
  );

  let session;
  if (sessionRows.length === 0) {
    const { rows } = await pool.query(
      'INSERT INTO game_sessions (user_id, date) VALUES ($1, $2) RETURNING *',
      [userId, today]
    );
    session = rows[0];
  } else {
    session = sessionRows[0];
  }

  if (session.solved) {
    return res.status(400).json({ error: 'Session already solved' });
  }

  const correct = guess.trim().toLowerCase() === word.toLowerCase();

  if (correct) {
    await pool.query(
      'UPDATE game_sessions SET solved = true, solved_at = NOW(), attempts = attempts + 1 WHERE id = $1',
      [session.id]
    );
    return res.json({ correct: true });
  }

  await pool.query(
    'UPDATE game_sessions SET attempts = attempts + 1 WHERE id = $1',
    [session.id]
  );
  return res.json({ correct: false });
});

// Fallback: serve index.html for all non-API routes (SPA support)
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

async function start() {
  await runMigrations();
  scheduleDailyWordCron();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
