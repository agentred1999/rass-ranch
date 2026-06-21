const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH =
  process.env.DB_PATH ||
  path.join(__dirname, '..', 'db', 'rass-ranch.db');

const dbDir = path.dirname(DB_PATH);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const rawDb = new DatabaseSync(DB_PATH);

rawDb.exec('PRAGMA journal_mode = WAL;');
rawDb.exec('PRAGMA foreign_keys = ON;');

rawDb.exec(`
  CREATE TABLE IF NOT EXISTS sheep (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    ear_tag TEXT NOT NULL UNIQUE
      CHECK(length(trim(ear_tag)) > 0),

    breed TEXT NOT NULL,

    sex TEXT NOT NULL
      CHECK (sex IN ('Ewe', 'Ram', 'Wether')),

    age_label TEXT,

    weight_lbs INTEGER
      CHECK(weight_lbs IS NULL OR weight_lbs > 0),

    color TEXT,

    status TEXT NOT NULL DEFAULT 'Available'
      CHECK (status IN ('Available', 'Reserved', 'Sold')),

    price_cents INTEGER NOT NULL
      CHECK(price_cents >= 0),

    notes TEXT,

    photo_url TEXT
      CHECK(photo_url IS NULL OR length(trim(photo_url)) > 0),

    sort_order INTEGER NOT NULL DEFAULT 0,

    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    name TEXT NOT NULL,
    contact TEXT NOT NULL,

    interest TEXT,

    sheep_id INTEGER,
    
    message TEXT,

    status TEXT NOT NULL DEFAULT 'New'
      CHECK (status IN ('New', 'Replied', 'Closed')),

    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),

    FOREIGN KEY (sheep_id)
      REFERENCES sheep(id)
      ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,

    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_sheep_status
    ON sheep(status);

  CREATE INDEX IF NOT EXISTS idx_sheep_sort_order
    ON sheep(sort_order);

  CREATE INDEX IF NOT EXISTS idx_inquiries_sheep_id
    ON inquiries(sheep_id);

  CREATE INDEX IF NOT EXISTS idx_inquiries_status
    ON inquiries(status);
`);

rawDb.exec(`
  CREATE TRIGGER IF NOT EXISTS sheep_updated_at
  AFTER UPDATE ON sheep
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN
    UPDATE sheep
    SET updated_at = datetime('now')
    WHERE id = OLD.id;
  END;
`);

rawDb.exec(`
  CREATE TRIGGER IF NOT EXISTS inquiries_updated_at
  AFTER UPDATE ON inquiries
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN
    UPDATE inquiries
    SET updated_at = datetime('now')
    WHERE id = OLD.id;
  END;
`);

module.exports = rawDb;