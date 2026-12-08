const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Ensure table exists
db.exec(`
  CREATE TABLE IF NOT EXISTS id_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER UNIQUE REFERENCES users(id),
    card_number TEXT UNIQUE,
    issued_date TEXT,
    expiry_date TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','lost','expired','cancelled')),
    reissue_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )
`);

router.get('/stats', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const total   = db.prepare("SELECT COUNT(*) as c FROM id_cards").get().c;
    const active  = db.prepare("SELECT COUNT(*) as c FROM id_cards WHERE status='active'").get().c;
    const issues  = db.prepare("SELECT COUNT(*) as c FROM id_cards WHERE status IN ('lost','expired','cancelled')").get().c;
    res.json({ total, active, issues });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/my', authenticate, (req, res) => {
  try {
    const card = db.prepare(`
      SELECT ic.*, u.name, u.email, u.roll_number,
             s.program, s.department, s.batch_year
      FROM id_cards ic
      JOIN users u ON ic.student_id = u.id
      LEFT JOIN students s ON s.user_id = u.id
      WHERE ic.student_id = ?
    `).get(req.user.id);
    if (!card) return res.status(404).json({ error: 'No ID card issued yet.' });
    res.json(card);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT ic.*, u.name as student_name, u.email, u.roll_number,
             s.program, s.department, s.batch_year
      FROM id_cards ic
      JOIN users u ON ic.student_id = u.id
      LEFT JOIN students s ON s.user_id = u.id
      ORDER BY ic.created_at DESC
    `).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/generate/:student_id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const student_id = parseInt(req.params.student_id);
    const user = db.prepare("SELECT * FROM users WHERE id=? AND role='student'").get(student_id);
    if (!user) return res.status(404).json({ error: 'Student not found.' });

    const existing = db.prepare("SELECT * FROM id_cards WHERE student_id=?").get(student_id);
    const year = new Date().getFullYear();
    const card_number = `MSRIM-${year}-${String(student_id).padStart(6, '0')}`;
    const issued_date = new Date().toISOString().split('T')[0];
    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 2);
    const expiry_date = expiry.toISOString().split('T')[0];

    if (existing) {
      db.prepare(`
        UPDATE id_cards SET card_number=?, issued_date=?, expiry_date=?, status='active',
          reissue_count=reissue_count+1 WHERE student_id=?
      `).run(card_number, issued_date, expiry_date, student_id);
      res.json({ message: 'ID card re-issued.', card_number });
    } else {
      db.prepare(`
        INSERT INTO id_cards (student_id, card_number, issued_date, expiry_date)
        VALUES (?,?,?,?)
      `).run(student_id, card_number, issued_date, expiry_date);
      res.json({ message: 'ID card issued.', card_number });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/generate-bulk', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const students = db.prepare(`
      SELECT u.id FROM users u
      LEFT JOIN id_cards ic ON ic.student_id = u.id
      WHERE u.role='student' AND ic.id IS NULL
    `).all();

    const year = new Date().getFullYear();
    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 2);
    const issued_date = new Date().toISOString().split('T')[0];
    const expiry_date = expiry.toISOString().split('T')[0];

    let count = 0;
    for (const s of students) {
      const card_number = `MSRIM-${year}-${String(s.id).padStart(6, '0')}`;
      try {
        db.prepare(`
          INSERT INTO id_cards (student_id, card_number, issued_date, expiry_date)
          VALUES (?,?,?,?)
        `).run(s.id, card_number, issued_date, expiry_date);
        count++;
      } catch { /* skip duplicates */ }
    }
    res.json({ message: `Bulk generation complete. ${count} cards issued.`, count });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/status', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required.' });
    db.prepare("UPDATE id_cards SET status=? WHERE id=?").run(status, req.params.id);
    res.json({ message: 'ID card status updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
