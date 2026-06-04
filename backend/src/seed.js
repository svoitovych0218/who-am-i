require('dotenv').config();

const { pool, runMigrations } = require('./db');

const SEED_WORD = process.env.SEED_WORD || 'resilient';

async function seed() {
  await runMigrations();
  const today = new Date().toISOString().slice(0, 10); // UTC date: YYYY-MM-DD
  await pool.query(
    `INSERT INTO daily_words (date, word)
     VALUES ($1, $2)
     ON CONFLICT (date) DO UPDATE SET word = EXCLUDED.word`,
    [today, SEED_WORD]
  );
  console.log(`Seeded word "${SEED_WORD}" for ${today}`);
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
