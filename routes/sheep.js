const express = require('express');
const db = require('../db');

const router = express.Router();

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
  };
}

router.get('/', (req, res) => {
  const { status } = req.query;
  let rows;

  if (status) {
    const allowed = ['Available', 'Reserved', 'Sold'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
    }
    rows = db.prepare('SELECT * FROM sheep WHERE status = ? ORDER BY sort_order ASC, id ASC').all(status);
  } else {
    rows = db.prepare('SELECT * FROM sheep ORDER BY sort_order ASC, id ASC').all();
  }

  res.json(rows.map(serializeSheep));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM sheep WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Sheep not found.' });
  res.json(serializeSheep(row));
});

module.exports = router;