const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const total            = db.prepare("SELECT COUNT(*) as c FROM anti_ragging_complaints").get().c;
    const under_investigation = db.prepare("SELECT COUNT(*) as c FROM anti_ragging_complaints WHERE status='under_investigation'").get().c;
    const resolved         = db.prepare("SELECT COUNT(*) as c FROM anti_ragging_complaints WHERE status='resolved' OR status='closed'").get().c;
    const anonymous_count  = db.prepare("SELECT COUNT(*) as c FROM anti_ragging_complaints WHERE is_anonymous=1").get().c;
    res.json({ total, under_investigation, resolved, anonymous_count });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — admin/hod/registrar see all; student sees own non-anonymous
router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const rows = db.prepare(`
        SELECT c.*, u.name as assigned_to_name
        FROM anti_ragging_complaints c
        LEFT JOIN users u ON c.assigned_to = u.id
        ORDER BY c.created_at DESC
      `).all();
      // Strip complainant_id from anonymous entries before sending
      const sanitized = rows.map(r => r.is_anonymous ? { ...r, complainant_id: null } : r);
      res.json(sanitized);
    } else {
      // Students only see their own non-anonymous complaints
      const rows = db.prepare(`
        SELECT * FROM anti_ragging_complaints
        WHERE complainant_id=? AND is_anonymous=0
        ORDER BY created_at DESC
      `).all(req.user.id);
      res.json(rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST / — any authenticated user submits a complaint
router.post('/', authenticate, (req, res) => {
  try {
    const { is_anonymous, accused_description, incident_date, incident_location, description, witnesses } = req.body;
    if (!description) return res.status(400).json({ error: 'Description is required.' });
    const anonymous = is_anonymous ? 1 : 0;
    // If anonymous, store NULL as complainant_id
    const complainant = anonymous ? null : req.user.id;
    const r = db.prepare(`
      INSERT INTO anti_ragging_complaints
        (complainant_id, is_anonymous, accused_description, incident_date, incident_location, description, witnesses)
      VALUES (?,?,?,?,?,?,?)
    `).run(complainant, anonymous, accused_description || null, incident_date || null, incident_location || null, description, witnesses || null);
    res.json({ id: r.lastInsertRowid, message: 'Complaint submitted. It will be reviewed by the Anti-Ragging Committee.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/status — admin/hod/registrar update status, remarks, action, assigned_to
router.put('/:id/status', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { status, committee_remarks, action_taken, assigned_to } = req.body;
    db.prepare(`
      UPDATE anti_ragging_complaints
      SET status=COALESCE(?,status),
          committee_remarks=COALESCE(?,committee_remarks),
          action_taken=COALESCE(?,action_taken),
          assigned_to=COALESCE(?,assigned_to)
      WHERE id=?
    `).run(status ?? null, committee_remarks ?? null, action_taken ?? null, assigned_to ?? null, req.params.id);
    res.json({ message: 'Complaint updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/resolve — admin/hod/registrar mark resolved
router.put('/:id/resolve', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    db.prepare(`
      UPDATE anti_ragging_complaints
      SET status='resolved', resolved_at=datetime('now')
      WHERE id=?
    `).run(req.params.id);
    res.json({ message: 'Complaint marked as resolved.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /:id — admin only
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM anti_ragging_complaints WHERE id=?").run(req.params.id);
    res.json({ message: 'Complaint deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
