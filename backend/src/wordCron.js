const Anthropic = require('@anthropic-ai/sdk');
const cron = require('node-cron');
const { pool } = require('./db');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const FALLBACK_WORDS = [
  'apple', 'bridge', 'candle', 'dance', 'eagle',
  'forest', 'garden', 'harbor', 'island', 'jungle',
  'kitchen', 'lantern', 'mirror', 'needle', 'ocean',
  'pillow', 'quarter', 'ribbon', 'shadow', 'temple',
  'umbrella', 'village', 'walnut', 'anchor', 'basket',
  'cobweb', 'dragon', 'flower', 'gravel', 'helmet',
];

function getTomorrowUTC() {
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return tomorrow.toISOString().slice(0, 10);
}

async function generateWordWithClaude() {
  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 16,
    messages: [
      {
        role: 'user',
        content:
          'Pick a single common English noun that most adults would know. Avoid proper nouns. Avoid words longer than 10 characters. Respond with only the word, nothing else.',
      },
    ],
  });

  const word = response.content[0]?.text?.trim().toLowerCase();
  if (!word) throw new Error('Empty response from Claude');
  if (!/^[a-z]{1,10}$/.test(word)) throw new Error(`Claude returned invalid word: "${word}"`);
  return word;
}

async function generateDailyWord() {
  const tomorrow = getTomorrowUTC();

  const { rows } = await pool.query('SELECT word FROM daily_words WHERE date = $1', [tomorrow]);
  if (rows.length > 0) {
    console.log(`[wordCron] Word for ${tomorrow} already exists: "${rows[0].word}", skipping`);
    return;
  }

  let word = null;
  const MAX_RETRIES = 3;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      word = await generateWordWithClaude();
      console.log(`[wordCron] Claude generated word for ${tomorrow}: "${word}" (attempt ${attempt})`);
      break;
    } catch (err) {
      console.error(`[wordCron] Claude attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt < MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      }
    }
  }

  if (!word) {
    word = FALLBACK_WORDS[Math.floor(Math.random() * FALLBACK_WORDS.length)];
    console.warn(`[wordCron] All Claude retries exhausted, using fallback word for ${tomorrow}: "${word}"`);
  }

  await pool.query(
    'INSERT INTO daily_words (date, word) VALUES ($1, $2) ON CONFLICT (date) DO NOTHING',
    [tomorrow, word]
  );
  console.log(`[wordCron] Inserted word "${word}" for ${tomorrow}`);
}

function scheduleDailyWordCron() {
  // Run at 21:00 UTC every day
  cron.schedule(
    '0 21 * * *',
    () => {
      console.log('[wordCron] Running daily word generation job');
      generateDailyWord().catch((err) => {
        console.error('[wordCron] Unexpected error in daily word job:', err);
      });
    },
    { timezone: 'UTC' }
  );
  console.log('[wordCron] Scheduled daily word generation at 21:00 UTC');
}

module.exports = { scheduleDailyWordCron, generateDailyWord };
