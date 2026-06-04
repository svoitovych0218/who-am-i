const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'whoami',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

async function checkConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}

async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_id BIGINT PRIMARY KEY,
      username    TEXT,
      display_name TEXT
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS daily_words (
      date DATE PRIMARY KEY,
      word TEXT NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS game_sessions (
      id          SERIAL PRIMARY KEY,
      user_id     BIGINT NOT NULL REFERENCES users(telegram_id),
      date        DATE NOT NULL,
      attempts    INT NOT NULL DEFAULT 0,
      solved      BOOLEAN NOT NULL DEFAULT FALSE,
      started_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      solved_at   TIMESTAMPTZ,
      UNIQUE (user_id, date)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS questions (
      id         SERIAL PRIMARY KEY,
      session_id INT NOT NULL REFERENCES game_sessions(id),
      question   TEXT NOT NULL,
      answer     TEXT NOT NULL,
      asked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

module.exports = { pool, checkConnection, runMigrations };
