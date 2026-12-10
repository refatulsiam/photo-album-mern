const express = require('express');
const cors = require('cors');
const { connectDB, dbState } = require('./utils/db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Health: DB ছাড়াই চলে — ফাংশন বেঁচে আছে কিনা এটাই জানায়।
app.get('/api/health', (req, res) => res.json({ ok: true, site: 'Our Story — আমাদের গল্প', time: new Date().toISOString(), db: dbState() }));

// DB-নির্ভর রুটের আগে কানেকশন (Vercel-এ ক্যাশ করা হয়, utils/db.js দেখুন)।
// /api/photos (পাবলিক গ্যালারি) DB ছাড়াও চলবে — তখন নমুনা ছবি দেখাবে,
// যাতে সাইট কখনো ফাঁকা/ভাঙা না দেখায়।
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  if (req.path.startsWith('/photos') && req.method === 'GET') return next();
  try {
    await connectDB();
    next();
  } catch (e) {
    res.status(503).json({ error: 'ডেটাবেজে সংযোগ হয়নি: ' + e.message, code: 'DB_UNAVAILABLE' });
  }
});

app.use('/api/photos', require('./routes/photos'));
app.use('/api/auth', require('./routes/auth'));

app.use('/api', (req, res) => res.status(404).json({ error: 'API route পাওয়া যায়নি: ' + req.path }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'সার্ভার সমস্যা হয়েছে' });
});

module.exports = app;
