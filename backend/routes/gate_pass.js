const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// GET /stats
router.get('/stats', authenticate, (req, res) => {
  try {
    const total    = db.prepare("SELECT COUNT(*) as c FROM gate_passes").get().c;
    const pending  = db.prepare("SELECT COUNT(*) as c FROM gate_passes WHERE final_status='pending'").get().c;
    const today    = new Date().toISOString().slice(0, 10);
    const approved_today = db.prepare(
      "SELECT COUNT(*) as c FROM gate_passes WHERE final_status='approved' AND DATE(created_at)=?"
    ).get(today).c;
    const visitors_today = db.prepare(
      "SELECT COUNT(*) as c FROM visitor_log WHERE DATE(check_in)=?"
    ).get(today).c;
    res.json({ total, pending, approved_today, visitors_today });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /visitors — admin/registrar
router.get('/visitors', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const visitors = db.prepare(
      "SELECT v.*, u.name as logged_by_name FROM visitor_log v LEFT JOIN users u ON v.logged_by=u.id ORDER BY v.check_in DESC"
    ).all();
    res.json(visitors);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /visitors — admin/registrar logs a visitor
router.post('/visitors', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { visitor_name, visitor_phone, visitor_id_type, visitor_id_number, purpose, person_to_meet, department, badge_number } = req.body;
    if (!visitor_name || !purpose) return res.status(400).json({ error: 'visitor_name and purpose are required.' });
    const r = db.prepare(`
      INSERT INTO visitor_log (visitor_name, visitor_phone, visitor_id_type, visitor_id_number, purpose, person_to_meet, department, badge_number, check_in, logged_by)
      VALUES (?,?,?,?,?,?,?,?,datetime('now'),?)
    `).run(visitor_name, visitor_phone || null, visitor_id_type || null, visitor_id_number || null, purpose, person_to_meet || null, department || null, badge_number || null, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Visitor logged.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /visitors/:id/checkout
router.put('/visitors/:id/checkout', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare("UPDATE visitor_log SET check_out=datetime('now') WHERE id=?").run(req.params.id);
    res.json({ message: 'Visitor checked out.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — list passes
router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'faculty'].includes(req.user.role);
    const { status } = req.query;
    if (isAdmin) {
      let q = "SELECT gp.*, u.name as student_name, u.email, u.department FROM gate_passes gp LEFT JOIN users u ON gp.student_id=u.id";
      const params = [];
      if (status) { q += " WHERE gp.final_status=?"; params.push(status); }
      q += " ORDER BY gp.created_at DESC";
      res.json(db.prepare(q).all(...params));
    } else {
      let q = "SELECT * FROM gate_passes WHERE student_id=?";
      const params = [req.user.id];
      if (status) { q += " AND final_status=?"; params.push(status); }
      q += " ORDER BY created_at DESC";
      res.json(db.prepare(q).all(...params));
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST / — student applies for pass
router.post('/', authenticate, (req, res) => {
  try {
    const { pass_type, reason, from_date, to_date, from_time, to_time, destination } = req.body;
    if (!pass_type || !reason || !from_date) return res.status(400).json({ error: 'pass_type, reason and from_date are required.' });
    const qr_code = `QR-${Date.now()}`;
    const r = db.prepare(`
      INSERT INTO gate_passes (student_id, pass_type, reason, from_date, to_date, from_time, to_time, destination, qr_code)
      VALUES (?,?,?,?,?,?,?,?,?)
    `).run(req.user.id, pass_type, reason, from_date, to_date || null, from_time || null, to_time || null, destination || null, qr_code);
    res.json({ id: r.lastInsertRowid, qr_code, message: 'Pass applied successfully.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/mentor-approve — faculty/hod
router.put('/:id/mentor-approve', authenticate, authorize('admin', 'hod', 'faculty'), (req, res) => {
  try {
    db.prepare("UPDATE gate_passes SET mentor_status='approved', approved_by=? WHERE id=?").run(req.user.id, req.params.id);
    // If HOD already approved, set final
    const pass = db.prepare("SELECT * FROM gate_passes WHERE id=?").get(req.params.id);
    if (pass && (pass.hod_status === 'approved' || pass.hod_status === 'skipped')) {
      db.prepare("UPDATE gate_passes SET final_status='approved' WHERE id=?").run(req.params.id);
    }
    res.json({ message: 'Mentor approval recorded.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/hod-approve — hod/admin
router.put('/:id/hod-approve', authenticate, authorize('admin', 'hod'), (req, res) => {
  try {
    db.prepare("UPDATE gate_passes SET hod_status='approved', approved_by=? WHERE id=?").run(req.user.id, req.params.id);
    const pass = db.prepare("SELECT * FROM gate_passes WHERE id=?").get(req.params.id);
    if (pass && pass.mentor_status === 'approved') {
      db.prepare("UPDATE gate_passes SET final_status='approved' WHERE id=?").run(req.params.id);
    }
    res.json({ message: 'HOD approval recorded.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/reject
router.put('/:id/reject', authenticate, authorize('admin', 'hod', 'faculty'), (req, res) => {
  try {
    const { reason } = req.body;
    const isHod = ['admin', 'hod'].includes(req.user.role);
    if (isHod) {
      db.prepare("UPDATE gate_passes SET hod_status='rejected', final_status='rejected' WHERE id=?").run(req.params.id);
    } else {
      db.prepare("UPDATE gate_passes SET mentor_status='rejected', final_status='rejected' WHERE id=?").run(req.params.id);
    }
    res.json({ message: 'Pass rejected.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
