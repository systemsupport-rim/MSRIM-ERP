const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Ensure table exists
db.exec(`
  CREATE TABLE IF NOT EXISTS doc_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER REFERENCES users(id),
    student_name TEXT,
    doc_type TEXT CHECK(doc_type IN ('marksheet','transcript','provisional_cert','migration_cert','bonafide','character_cert','experience_letter','other')),
    description TEXT,
    urgency TEXT DEFAULT 'normal' CHECK(urgency IN ('normal','urgent')),
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','processing','ready','delivered','rejected')),
    estimated_days INTEGER DEFAULT 3,
    remarks TEXT,
    requested_at TEXT DEFAULT (datetime('now')),
    completed_at TEXT,
    handled_by INTEGER REFERENCES users(id)
  )
`);

router.get('/stats', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const total   = db.prepare("SELECT COUNT(*) as c FROM doc_requests").get().c;
    const pending = db.prepare("SELECT COUNT(*) as c FROM doc_requests WHERE status='pending'").get().c;
    const ready   = db.prepare("SELECT COUNT(*) as c FROM doc_requests WHERE status='ready'").get().c;
    const avg_row = db.prepare(`
      SELECT AVG(CAST(julianday(completed_at) - julianday(requested_at) AS REAL)) as avg_days
      FROM doc_requests WHERE completed_at IS NOT NULL
    `).get();
    const avg_processing_days = avg_row.avg_days ? Math.round(avg_row.avg_days * 10) / 10 : null;
    res.json({ total, pending, ready, avg_processing_days });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const rows = db.prepare(`
        SELECT dr.*, u.name as handler_name
        FROM doc_requests dr
        LEFT JOIN users u ON dr.handled_by = u.id
        ORDER BY
          CASE dr.urgency WHEN 'urgent' THEN 1 ELSE 2 END,
          dr.requested_at DESC
      `).all();
      res.json(rows);
    } else {
      const rows = db.prepare("SELECT * FROM doc_requests WHERE student_id=? ORDER BY requested_at DESC").all(req.user.id);
      res.json(rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, (req, res) => {
  try {
    const { doc_type, description, urgency } = req.body;
    if (!doc_type) return res.status(400).json({ error: 'doc_type is required.' });
    const r = db.prepare(`
      INSERT INTO doc_requests (student_id, student_name, doc_type, description, urgency)
      VALUES (?,?,?,?,?)
    `).run(req.user.id, req.user.name, doc_type, description || '', urgency || 'normal');
    res.json({ id: r.lastInsertRowid, message: 'Document request submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/status', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { status, remarks, estimated_days } = req.body;
    const completed_at = (status === 'delivered' || status === 'rejected') ? "datetime('now')" : null;
    if (completed_at) {
      db.prepare(`
        UPDATE doc_requests
        SET status=COALESCE(?,status), remarks=COALESCE(?,remarks),
            estimated_days=COALESCE(?,estimated_days), handled_by=?,
            completed_at=datetime('now')
        WHERE id=?
      `).run(status ?? null, remarks ?? null, estimated_days ?? null, req.user.id, req.params.id);
    } else {
      db.prepare(`
        UPDATE doc_requests
        SET status=COALESCE(?,status), remarks=COALESCE(?,remarks),
            estimated_days=COALESCE(?,estimated_days), handled_by=?
        WHERE id=?
      `).run(status ?? null, remarks ?? null, estimated_days ?? null, req.user.id, req.params.id);
    }
    res.json({ message: 'Document request updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM doc_requests WHERE id=?").run(req.params.id);
    res.json({ message: 'Request deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
