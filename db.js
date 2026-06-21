const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(
  path.join(__dirname, 'rass.db')
);

db.exec(`
CREATE TABLE IF NOT EXISTS sheep (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ear_tag TEXT,
  breed TEXT,
  sex TEXT,
  age_label TEXT,
  weight_lbs INTEGER,
  color TEXT,
  status TEXT,
  price_cents INTEGER,
  notes TEXT,
  photo_url TEXT,
  sort_order INTEGER DEFAULT 0
);
`);

module.exports = db;