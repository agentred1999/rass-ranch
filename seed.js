require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set in .env — skipping admin user creation.');
    return;
  }

  const existing = db.prepare('SELECT id FROM admin_users WHERE email = ?').get(email);
  const hash = bcrypt.hashSync(password, 10);

  if (existing) {
    db.prepare('UPDATE admin_users SET password_hash = ? WHERE email = ?').run(hash, email);
    console.log(`Updated password for existing admin: ${email}`);
  } else {
    db.prepare('INSERT INTO admin_users (email, password_hash) VALUES (?, ?)').run(email, hash);
    console.log(`Created admin user: ${email}`);
  }
}

function seedSheep() {
  const count = db.prepare('SELECT COUNT(*) AS n FROM sheep').get().n;
  if (count > 0) {
    console.log(`Sheep table already has ${count} record(s) — skipping sample data.`);
    return;
  }

  const insert = db.prepare(`
    INSERT INTO sheep (ear_tag, breed, sex, age_label, weight_lbs, color, status, price_cents, notes, photo_url, sort_order)
    VALUES (@ear_tag, @breed, @sex, @age_label, @weight_lbs, @color, @status, @price_cents, @notes, @photo_url, @sort_order)
  `);

  const samples = [
    { ear_tag: '#014', breed: 'Hair Sheep', sex: 'Ewe', age_label: '3 months', weight_lbs: 45, color: 'White', status: 'Available', price_cents: 27500, notes: 'Weaned, healthy', photo_url: '/images/sheep1.jpeg', sort_order: 1 },
    { ear_tag: '#021', breed: 'Hair Sheep', sex: 'Ewe', age_label: '14 months', weight_lbs: 105, color: 'White', status: 'Available', price_cents: 42500, notes: 'Open', photo_url: '/images/sheep2.jpeg', sort_order: 2 },
    { ear_tag: '#033', breed: 'Hair Sheep', sex: 'Ewe', age_label: '2 months', weight_lbs: 32, color: 'White', status: 'Available', price_cents: 25000, notes: 'Weaned, healthy', photo_url: '/images/sheep3.jpeg', sort_order: 3 },
    { ear_tag: '#027', breed: 'Hair Sheep', sex: 'Ewe', age_label: '3 months', weight_lbs: 40, color: 'White', status: 'Reserved', price_cents: 27500, notes: 'Weaned, healthy', photo_url: '/images/sheep4.jpeg', sort_order: 4 },
    { ear_tag: '#009', breed: 'Hair Sheep', sex: 'Ewe', age_label: '2 years', weight_lbs: 115, color: 'White / Cream', status: 'Available', price_cents: 50000, notes: 'Proven mother', photo_url: '/images/sheep5.jpeg', sort_order: 5 },
    { ear_tag: '#034', breed: 'Hair Sheep', sex: 'Ewe', age_label: '18 months', weight_lbs: 110, color: 'White / Cream', status: 'Available', price_cents: 45000, notes: 'Open', photo_url: '/images/sheep6.jpeg', sort_order: 6 },
  ];

  const insertMany = (rows) => {
    db.exec('BEGIN');
    try {
      for (const row of rows) insert.run(row);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };

  insertMany(samples);
  console.log(`Inserted ${samples.length} sample sheep listings.`);
}

seedAdmin();
seedSheep();
console.log('Seed complete.');