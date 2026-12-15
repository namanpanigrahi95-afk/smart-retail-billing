// Billora server: one Express app that serves the API (/api/...) AND the React website.
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const { connectDB } = require('./db');
const { seed } = require('./seed');
const { requireAuth, requireAdmin } = require('./middleware/auth');

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'dev-only-secret-change-me';
  console.warn('JWT_SECRET not set, using a development secret');
}

const app = express();
app.set('trust proxy', 1); // so req.ip shows the real visitor IP on Render
app.use(express.json({ limit: '200kb' }));

// ---------- API routes ----------
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', requireAuth, require('./routes/products'));
app.use('/api/bills', requireAuth, require('./routes/bills'));
app.use('/api', requireAuth, requireAdmin, require('./routes/admin')); // dashboard, users, logs, ai

// Unknown /api URL -> 404 JSON
app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));

// ---------- React website (built files from client/dist) ----------
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html'))); // let React Router handle pages
}

// Any unexpected error -> clean JSON message instead of crashing
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => seed())
  .then((seeded) => {
    if (seeded) console.log('Demo data created (admin@billora.in / admin123)');
    app.listen(PORT, () => console.log(`Billora running on http://localhost:${PORT}`));
  })
  .catch((e) => {
    console.error('Failed to start:', e.message);
    process.exit(1);
  });
