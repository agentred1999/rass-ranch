const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const { sendInquiryNotification } = require('../email');

const router = express.Router();

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many inquiries submitted. Please try again later.' },
});

function isBlank(value) {
  return typeof value !== 'string' || value.trim().length === 0;
}

router.post('/', inquiryLimiter, async (req, res) => {
  const { name, contact, interest, sheepId, message, website } = req.body || {};

  if (typeof website === 'string' && website.trim().length > 0) {
    return res.status(200).json({ ok: true });
  }

  if (isBlank(name)) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  if (isBlank(contact)) {
    return res.status(400).json({ error: 'An email or phone number is required so we can reach you back.' });
  }
  if (name.length > 200 || contact.length > 200) {
    return res.status(400).json({ error: 'Name and contact must be under 200 characters.' });
  }
  if (message && message.length > 4000) {
    return res.status(400).json({ error: 'Message is too long (4000 character limit).' });
  }

  let resolvedSheepId = null;
  if (sheepId !== undefined && sheepId !== null && sheepId !== '') {
    const sheepRow = db.prepare('SELECT id FROM sheep WHERE id = ?').get(sheepId);
    if (!sheepRow) {
      return res.status(400).json({ error: 'Selected sheep listing was not found.' });
    }
    resolvedSheepId = sheepRow.id;
  }

  const insert = db.prepare(`
    INSERT INTO inquiries (name, contact, interest, sheep_id, message)
    VALUES (@name, @contact, @interest, @sheep_id, @message)
  `);

  const result = insert.run({
    name: name.trim(),
    contact: contact.trim(),
    interest: interest ? String(interest).trim().slice(0, 300) : null,
    sheep_id: resolvedSheepId,
    message: message ? message.trim() : null,
  });

  sendInquiryNotification({
    name: name.trim(),
    contact: contact.trim(),
    interest: interest ? String(interest).trim() : null,
    message: message ? message.trim() : null,
  }).catch((err) => console.error('[inquiries] email notification error:', err));

  res.status(201).json({ ok: true, id: result.lastInsertRowid });
});

module.exports = router;