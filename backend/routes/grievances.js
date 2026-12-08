const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Staff list for assigning grievances
router.get('/assignable-staff', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const staff = db.prepare("SELECT id, name, role, designation FROM users WHERE role IN ('admin','hod','registrar','faculty') AND is_active=1 ORDER BY name").all();
    res.json(staff);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', authenticate, (req, res) => {
  try {
    const total    = db.prepare("SELECT COUNT(*) as c FROM grievances").get().c;
    const open     = db.prepare("SELECT COUNT(*) as c FROM grievances WHERE status='open' OR status='in_progress'").get().c;
    const resolved = db.prepare("SELECT COUNT(*) as c FROM grievances WHERE status='resolved' OR status='closed'").get().c;
    const urgent   = db.prepare("SELECT COUNT(*) as c FROM grievances WHERE priority='urgent' AND (status='open' OR status='in_progress')").get().c;
    res.json({ total, open, resolved, urgent });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const grievances = db.prepare(`
        SELECT g.*, u.name as assigned_to_name
        FROM grievances g LEFT JOIN users u ON g.assigned_to=u.id
        ORDER BY
          CASE g.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
          g.created_at DESC
      `).all();
      res.json(grievances);
    } else {
      const grievances = db.prepare("SELECT * FROM grievances WHERE student_id=? ORDER BY created_at DESC").all(req.user.id);
      res.json(grievances);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, (req, res) => {
  try {
    const { category, subject, description, priority } = req.body;
    if (!category || !subject || !description) return res.status(400).json({ error: 'category, subject and description are required.' });
    const r = db.prepare(`
      INSERT INTO grievances (student_id, student_name, category, subject, description, priority)
      VALUES (?,?,?,?,?,?)
    `).run(req.user.id, req.user.name, category, subject, description, priority || 'medium');
    res.json({ id: r.lastInsertRowid, message: 'Grievance submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'registrar'].includes(req.user.role);
    const g = db.prepare(`
      SELECT g.*, u.name as assigned_to_name
      FROM grievances g LEFT JOIN users u ON g.assigned_to=u.id
      WHERE g.id=?
    `).get(req.params.id);
    if (!g) return res.status(404).json({ error: 'Not found.' });
    if (!isAdmin && g.student_id !== req.user.id) return res.status(403).json({ error: 'Access denied.' });
    res.json(g);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { status, assigned_to, resolution, priority } = req.body;
    const resolved_at = (status === 'resolved' || status === 'closed') ? new Date().toISOString() : null;
    db.prepare(`
      UPDATE grievances
      SET status=COALESCE(?,status), assigned_to=COALESCE(?,assigned_to),
          resolution=COALESCE(?,resolution), priority=COALESCE(?,priority),
          resolved_at=COALESCE(?,resolved_at)
      WHERE id=?
    `).run(status ?? null, assigned_to ?? null, resolution ?? null, priority ?? null, resolved_at, req.params.id);
    res.json({ message: 'Grievance updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM grievances WHERE id=?").run(req.params.id);
    res.json({ message: 'Grievance deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
