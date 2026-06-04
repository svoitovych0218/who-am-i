require('dotenv').config();

const express = require('express');
const path = require('path');
const { checkConnection, runMigrations } = require('./db');
const { telegramAuth } = require('./telegramAuth');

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

// All /api routes require valid Telegram initData
app.use('/api', telegramAuth);

app.get('/api/me', (req, res) => {
  res.json({ user: req.telegramUser });
});

// Fallback: serve index.html for all non-API routes (SPA support)
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

async function start() {
  await runMigrations();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
