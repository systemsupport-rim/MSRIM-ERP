const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Ensure table exists
db.exec(`
  CREATE TABLE IF NOT EXISTS certificate_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER REFERENCES users(id),
    student_name TEXT,
    cert_type TEXT CHECK(cert_type IN ('bonafide','noc','transfer','conduct','study','migration','provisional','custom')),
    purpose TEXT,
    address TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','issued')),
    remarks TEXT,
    cert_number TEXT UNIQUE,
    issued_at TEXT,
    reviewed_by INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  )
`);

router.get('/stats', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const total   = db.prepare("SELECT COUNT(*) as c FROM certificate_requests").get().c;
    const pending = db.prepare("SELECT COUNT(*) as c FROM certificate_requests WHERE status='pending'").get().c;
    const issued  = db.prepare("SELECT COUNT(*) as c FROM certificate_requests WHERE status='issued'").get().c;
    const byType  = db.prepare("SELECT cert_type, COUNT(*) as cnt FROM certificate_requests GROUP BY cert_type").all();
    res.json({ total, pending, issued, byType });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const rows = db.prepare(`
        SELECT cr.*, u.name as reviewer_name
        FROM certificate_requests cr
        LEFT JOIN users u ON cr.reviewed_by = u.id
        ORDER BY cr.created_at DESC
      `).all();
      res.json(rows);
    } else {
      const rows = db.prepare("SELECT * FROM certificate_requests WHERE student_id=? ORDER BY created_at DESC").all(req.user.id);
      res.json(rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, (req, res) => {
  try {
    const { cert_type, purpose, address } = req.body;
    if (!cert_type || !purpose) return res.status(400).json({ error: 'cert_type and purpose are required.' });
    const r = db.prepare(`
      INSERT INTO certificate_requests (student_id, student_name, cert_type, purpose, address)
      VALUES (?,?,?,?,?)
    `).run(req.user.id, req.user.name, cert_type, purpose, address || '');
    res.json({ id: r.lastInsertRowid, message: 'Certificate request submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/approve', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const req_row = db.prepare("SELECT * FROM certificate_requests WHERE id=?").get(req.params.id);
    if (!req_row) return res.status(404).json({ error: 'Request not found.' });
    const year = new Date().getFullYear();
    const prefix = (req_row.cert_type || 'CUS').toUpperCase().slice(0, 3);
    const cert_number = `CERT-${year}-${prefix}-${String(req_row.id).padStart(5, '0')}`;
    db.prepare(`
      UPDATE certificate_requests
      SET status='issued', cert_number=?, issued_at=datetime('now'), reviewed_by=?
      WHERE id=?
    `).run(cert_number, req.user.id, req.params.id);
    res.json({ message: 'Certificate approved and issued.', cert_number });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/reject', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { remarks } = req.body;
    db.prepare(`
      UPDATE certificate_requests SET status='rejected', remarks=?, reviewed_by=? WHERE id=?
    `).run(remarks || '', req.user.id, req.params.id);
    res.json({ message: 'Certificate request rejected.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM certificate_requests WHERE id=?").run(req.params.id);
    res.json({ message: 'Request deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
