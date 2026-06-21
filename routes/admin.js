const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const { verifyLogin, issueToken, cookieOptions, requireAuth, TOKEN_COOKIE } = require('../auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait a few minutes and try again.' },
});

router.post('/login', loginLimiter, (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = verifyLogin(email, password);
  if (!user) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }

  const token = issueToken(user);
  res.cookie(TOKEN_COOKIE, token, cookieOptions());
  res.json({ ok: true, email: user.email });
});

router.post('/logout', (req, res) => {
  res.clearCookie(TOKEN_COOKIE, { ...cookieOptions(), maxAge: 0 });
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ email: req.admin.email });
});

router.use(requireAuth);

function serializeSheep(row) {
  return {
    id: row.id,
    earTag: row.ear_tag,
    breed: row.breed,
    sex: row.sex,
    ageLabel: row.age_label,
    weightLbs: row.weight_lbs,
    color: row.color,
    status: row.status,
    price: row.price_cents / 100,
    notes: row.notes,
    photoUrl: row.photo_url,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SEX_VALUES = ['Ewe', 'Ram', 'Wether'];
const STATUS_VALUES = ['Available', 'Reserved', 'Sold'];

function validateSheepInput(body, { partial = false } = {}) {
  const errors = [];
  const out = {};

  function need(field) {
    if (!partial && (body[field] === undefined || body[field] === null || body[field] === '')) {
      errors.push(`${field} is required.`);
      return false;
    }
    return body[field] !== undefined;
  }

  if (need('earTag')) out.ear_tag = String(body.earTag).trim();
  if (need('breed')) out.breed = String(body.breed).trim();
  if (need('sex')) {
    if (!SEX_VALUES.includes(body.sex)) errors.push(`sex must be one of: ${SEX_VALUES.join(', ')}`);
    else out.sex = body.sex;
  }
  if (body.ageLabel !== undefined) out.age_label = body.ageLabel ? String(body.ageLabel).trim() : null;
  if (body.weightLbs !== undefined) {
    const w = body.weightLbs === null || body.weightLbs === '' ? null : Number(body.weightLbs);
    if (w !== null && (!Number.isFinite(w) || w <= 0)) errors.push('weightLbs must be a positive number.');
    else out.weight_lbs = w;
  }
  if (body.color !== undefined) out.color = body.color ? String(body.color).trim() : null;
  if (body.status !== undefined) {
    if (!STATUS_VALUES.includes(body.status)) errors.push(`status must be one of: ${STATUS_VALUES.join(', ')}`);
    else out.status = body.status;
  }
  if (need('price')) {
    const p = Number(body.price);
    if (!Number.isFinite(p) || p < 0) errors.push('price must be a non-negative number.');
    else out.price_cents = Math.round(p * 100);
  }
  if (body.notes !== undefined) out.notes = body.notes ? String(body.notes).trim() : null;
  if (body.photoUrl !== undefined) out.photo_url = body.photoUrl ? String(body.photoUrl).trim() : null;
  if (body.sortOrder !== undefined) {
    const s = Number(body.sortOrder);
    out.sort_order = Number.isFinite(s) ? s : 0;
  }

  return { errors, data: out };
}

router.get('/sheep', (req, res) => {
  const rows = db.prepare('SELECT * FROM sheep ORDER BY sort_order ASC, id ASC').all();
  res.json(rows.map(serializeSheep));
});

router.post('/sheep', (req, res) => {
  const { errors, data } = validateSheepInput(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });

  if (data.sort_order === undefined) {
    const max = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM sheep').get().m;
    data.sort_order = max + 1;
  }
  if (data.status === undefined) data.status = 'Available';

  try {
    const insert = db.prepare(`
      INSERT INTO sheep (ear_tag, breed, sex, age_label, weight_lbs, color, status, price_cents, notes, photo_url, sort_order)
      VALUES (@ear_tag, @breed, @sex, @age_label, @weight_lbs, @color, @status, @price_cents, @notes, @photo_url, @sort_order)
    `);
    const result = insert.run(data);
    const row = db.prepare('SELECT * FROM sheep WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(serializeSheep(row));
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: `Ear tag ${data.ear_tag} is already in use.` });
    }
    console.error('[admin/sheep] insert error:', err);
    res.status(500).json({ error: 'Failed to create sheep listing.' });
  }
});

router.put('/sheep/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM sheep WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Sheep not found.' });

  const { errors, data } = validateSheepInput(req.body || {}, { partial: true });
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });
  if (Object.keys(data).length === 0) {
    return res.status(400).json({ error: 'No fields to update were provided.' });
  }

  const setClause = Object.keys(data).map((key) => `${key} = @${key}`).join(', ');
  try {
    db.prepare(`UPDATE sheep SET ${setClause} WHERE id = @id`).run({ ...data, id: existing.id });
    const row = db.prepare('SELECT * FROM sheep WHERE id = ?').get(existing.id);
    res.json(serializeSheep(row));
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: `Ear tag ${data.ear_tag} is already in use.` });
    }
    console.error('[admin/sheep] update error:', err);
    res.status(500).json({ error: 'Failed to update sheep listing.' });
  }
});

router.delete('/sheep/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM sheep WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Sheep not found.' });

  db.prepare('DELETE FROM sheep WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

router.get('/inquiries', (req, res) => {
  const rows = db.prepare(`
    SELECT inquiries.*, sheep.ear_tag AS sheep_ear_tag
    FROM inquiries
    LEFT JOIN sheep ON sheep.id = inquiries.sheep_id
    ORDER BY inquiries.created_at DESC
  `).all();

  res.json(rows.map((row) => ({
    id: row.id,
    name: row.name,
    contact: row.contact,
    interest: row.interest,
    sheepId: row.sheep_id,
    sheepEarTag: row.sheep_ear_tag,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  })));
});

router.put('/inquiries/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM inquiries WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Inquiry not found.' });

  const { status } = req.body || {};
  const allowed = ['New', 'Replied', 'Closed'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
  }

  db.prepare('UPDATE inquiries SET status = ? WHERE id = ?').run(status, existing.id);
  res.json({ ok: true });
});

module.exports = router;