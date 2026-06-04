const { pool } = require('./db');

async function getTodaysWord() {
  const today = new Date().toISOString().slice(0, 10); // UTC date: YYYY-MM-DD
  const { rows } = await pool.query(
    'SELECT word FROM daily_words WHERE date = $1',
    [today]
  );
  return rows.length > 0 ? rows[0].word : null;
}

module.exports = { getTodaysWord };
