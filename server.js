require('dotenv').config();

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

const sheepRoutes = require('./routes/sheep');
const inquiryRoutes = require('./routes/inquiries');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 4000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/admin', express.static(path.join(__dirname, '..', 'public', 'admin')));

app.use('/api/sheep', sheepRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'rass-ranch-backend', time: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.type('text/plain').send('Rass Ranch backend is running. See /api/health, /api/sheep, /admin.');
});

app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes('not allowed by CORS')) {
    return res.status(403).json({ error: err.message });
  }
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong on our end.' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.listen(PORT, () => {
  console.log(`Rass Ranch backend listening on port ${PORT}`);
  if (allowedOrigins.length === 0) {
    console.warn('[server] WARNING: ALLOWED_ORIGINS is empty — no browser-based frontend will be able to call this API.');
  } else {
    console.log(`[server] Allowed origins: ${allowedOrigins.join(', ')}`);
  }
});