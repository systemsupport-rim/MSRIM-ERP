const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'hod', 'registrar', 'faculty'), (req, res) => {
  try {
    const total  = db.prepare("SELECT COUNT(*) as c FROM discipline_records").get().c;
    const open   = db.prepare("SELECT COUNT(*) as c FROM discipline_records WHERE status='open'").get().c;
    const fines  = db.prepare("SELECT COALESCE(SUM(fine_amount),0) as s FROM discipline_records WHERE fine_paid=0 AND fine_amount>0").get().s;
    const resolved = db.prepare("SELECT COUNT(*) as c FROM discipline_records WHERE status='resolved'").get().c;
    const by_type = db.prepare("SELECT incident_type, COUNT(*) as count FROM discipline_records GROUP BY incident_type").all();
    res.json({ total, open, resolved, fines_pending: fines, by_type });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — admin/hod/registrar sees all; student sees own
router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'registrar', 'faculty'].includes(req.user.role);
    if (isAdmin) {
      const rows = db.prepare(`
        SELECT dr.*, u.name as student_name, u.usn, u.department,
               r.name as reporter_name
        FROM discipline_records dr
        LEFT JOIN users u ON dr.student_id=u.id
        LEFT JOIN users r ON dr.reported_by=r.id
        ORDER BY dr.created_at DESC
      `).all();
      return res.json(rows);
    }
    const rows = db.prepare("SELECT * FROM discipline_records WHERE student_id=? ORDER BY created_at DESC").all(req.user.id);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST / — admin/hod/registrar/faculty reports incident
router.post('/', authenticate, authorize('admin', 'hod', 'registrar', 'faculty'), (req, res) => {
  try {
    const { student_id, incident_type, incident_date, description, action_taken, fine_amount } = req.body;
    if (!student_id || !incident_type || !incident_date || !description) {
      return res.status(400).json({ error: 'student_id, incident_type, incident_date and description are required.' });
    }
    const r = db.prepare(`
      INSERT INTO discipline_records (student_id, incident_type, incident_date, description, action_taken, fine_amount, reported_by)
      VALUES (?,?,?,?,?,?,?)
    `).run(student_id, incident_type, incident_date, description, action_taken || null, fine_amount || 0, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Incident recorded.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/resolve
router.put('/:id/resolve', authenticate, authorize('admin', 'hod'), (req, res) => {
  try {
    db.prepare("UPDATE discipline_records SET status='resolved' WHERE id=?").run(req.params.id);
    res.json({ message: 'Record resolved.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/fine-paid
router.put('/:id/fine-paid', authenticate, authorize('admin', 'accounts'), (req, res) => {
  try {
    db.prepare("UPDATE discipline_records SET fine_paid=1 WHERE id=?").run(req.params.id);
    res.json({ message: 'Fine marked as paid.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /:id
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM discipline_records WHERE id=?").run(req.params.id);
    res.json({ message: 'Record deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
