const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Shared query to compute per-student attendance %
// attendance.student_id references students(id); students.user_id references users(id)
const VIOLATION_QUERY = (threshold_col) => `
  SELECT u.id as user_id, u.name, s.roll_number, s.enrollment_number,
         ROUND(AVG(CASE WHEN a.status='present' THEN 100.0 ELSE 0 END), 2) as attendance_pct
  FROM attendance a
  JOIN students s ON a.student_id = s.id
  JOIN users u ON s.user_id = u.id
  GROUP BY u.id
  HAVING attendance_pct < (
    SELECT ${threshold_col} FROM attendance_policy WHERE is_active=1 ORDER BY id DESC LIMIT 1
  )
  ORDER BY attendance_pct ASC
`;

// GET / — admin/hod/registrar see all policies; others see active policy only
router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const policies = db.prepare("SELECT * FROM attendance_policy ORDER BY created_at DESC").all();
      res.json(policies);
    } else {
      const policy = db.prepare("SELECT * FROM attendance_policy WHERE is_active=1 ORDER BY id DESC LIMIT 1").get();
      res.json(policy ? [policy] : []);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST / — create policy (admin/registrar)
router.post('/', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, min_percentage, warning_percentage, action, notify_parent, notify_student } = req.body;
    if (!name) return res.status(400).json({ error: 'Policy name is required.' });
    const r = db.prepare(`
      INSERT INTO attendance_policy (name, min_percentage, warning_percentage, action, notify_parent, notify_student)
      VALUES (?,?,?,?,?,?)
    `).run(name, min_percentage ?? 75, warning_percentage ?? 80, action || 'both',
           notify_parent !== undefined ? (notify_parent ? 1 : 0) : 1,
           notify_student !== undefined ? (notify_student ? 1 : 0) : 1);
    res.json({ id: r.lastInsertRowid, message: 'Policy created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id — update policy (admin/registrar)
router.put('/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, min_percentage, warning_percentage, action, notify_parent, notify_student, is_active } = req.body;
    db.prepare(`
      UPDATE attendance_policy
      SET name=COALESCE(?,name),
          min_percentage=COALESCE(?,min_percentage),
          warning_percentage=COALESCE(?,warning_percentage),
          action=COALESCE(?,action),
          notify_parent=COALESCE(?,notify_parent),
          notify_student=COALESCE(?,notify_student),
          is_active=COALESCE(?,is_active)
      WHERE id=?
    `).run(name ?? null, min_percentage ?? null, warning_percentage ?? null, action ?? null,
           notify_parent !== undefined ? (notify_parent ? 1 : 0) : null,
           notify_student !== undefined ? (notify_student ? 1 : 0) : null,
           is_active !== undefined ? (is_active ? 1 : 0) : null,
           req.params.id);
    res.json({ message: 'Policy updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /:id — admin only
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM attendance_policy WHERE id=?").run(req.params.id);
    res.json({ message: 'Policy deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /violations — students below warning threshold
router.get('/violations', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    // Check if attendance table has any rows first
    const hasData = db.prepare("SELECT COUNT(*) as c FROM attendance").get().c;
    if (!hasData) return res.json([]);
    const rows = db.prepare(VIOLATION_QUERY('warning_percentage')).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /at-risk — students below min threshold (exam block candidates)
router.get('/at-risk', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const hasData = db.prepare("SELECT COUNT(*) as c FROM attendance").get().c;
    if (!hasData) return res.json([]);
    const rows = db.prepare(VIOLATION_QUERY('min_percentage')).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /notify-violations — trigger notifications (simulated)
router.post('/notify-violations', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const hasData = db.prepare("SELECT COUNT(*) as c FROM attendance").get().c;
    if (!hasData) return res.json({ notified: 0, message: 'No attendance data found.' });
    const violations = db.prepare(VIOLATION_QUERY('warning_percentage')).all();
    const count = violations.length;
    res.json({ notified: count, message: `Notifications sent to ${count} student(s) with attendance below warning threshold.` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
