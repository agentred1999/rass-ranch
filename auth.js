const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_COOKIE = 'rass_admin_token';
const TOKEN_TTL = '12h';

if (!JWT_SECRET || JWT_SECRET === 'change-this-to-a-long-random-string') {
  console.warn('[auth] WARNING: JWT_SECRET is missing or using the example placeholder. Set a real random value before deploying.');
}

function verifyLogin(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = db.prepare('SELECT * FROM admin_users WHERE email = ?').get(normalizedEmail);
  if (!user) return null;
  const ok = bcrypt.compareSync(String(password || ''), user.password_hash);
  if (!ok) return null;
  return { id: user.id, email: user.email };
}

function issueToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

function cookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  };
}

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[TOKEN_COOKIE];
  if (!token) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.admin = { id: payload.sub, email: payload.email };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
}

module.exports = { verifyLogin, issueToken, cookieOptions, requireAuth, TOKEN_COOKIE };