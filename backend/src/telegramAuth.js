const crypto = require('crypto');
const { pool } = require('./db');

function validateInitData(initData, botToken) {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  params.delete('hash');

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (computedHash !== hash) return null;

  const userParam = params.get('user');
  if (!userParam) return null;

  return JSON.parse(userParam);
}

async function telegramAuth(req, res, next) {
  const initData = req.headers['x-telegram-init-data'];
  if (!initData) {
    return res.status(401).json({ error: 'Missing x-telegram-init-data header' });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return res.status(500).json({ error: 'Server misconfigured: missing bot token' });
  }

  let user;
  try {
    user = validateInitData(initData, botToken);
  } catch {
    return res.status(401).json({ error: 'Invalid initData' });
  }

  if (!user) {
    return res.status(401).json({ error: 'Invalid initData' });
  }

  const displayName = [user.first_name, user.last_name].filter(Boolean).join(' ');
  await pool.query(
    `INSERT INTO users (telegram_id, username, display_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (telegram_id)
     DO UPDATE SET username = EXCLUDED.username, display_name = EXCLUDED.display_name`,
    [user.id, user.username || null, displayName || null]
  );

  req.telegramUser = user;
  next();
}

module.exports = { telegramAuth };
