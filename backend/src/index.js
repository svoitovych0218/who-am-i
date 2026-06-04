require('dotenv').config();

const express = require('express');
const path = require('path');
const { checkConnection } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Serve React build as static files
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

// Fallback: serve index.html for all non-API routes (SPA support)
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
