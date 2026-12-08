const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const total                 = db.prepare("SELECT COUNT(*) as c FROM icc_complaints").get().c;
    const under_inquiry         = db.prepare("SELECT COUNT(*) as c FROM icc_complaints WHERE status='under_inquiry'").get().c;
    const resolved              = db.prepare("SELECT COUNT(*) as c FROM icc_complaints WHERE status='resolved' OR status='closed'").get().c;
    const pending_acknowledgement = db.prepare("SELECT COUNT(*) as c FROM icc_complaints WHERE status='received'").get().c;
    res.json({ total, under_inquiry, resolved, pending_acknowledgement });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — admin/hod/registrar see all; student/faculty see own
router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'hod', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const rows = db.prepare(`
        SELECT c.*, u.name as assigned_to_name
        FROM icc_complaints c
        LEFT JOIN users u ON c.assigned_to = u.id
        ORDER BY c.created_at DESC
      `).all();
      // Never expose complainant_id for anonymous entries
      const sanitized = rows.map(r => r.is_anonymous ? { ...r, complainant_id: null, complainant_name: 'Anonymous' } : r);
      res.json(sanitized);
    } else {
      const rows = db.prepare(`
        SELECT * FROM icc_complaints
        WHERE complainant_id=?
        ORDER BY created_at DESC
      `).all(req.user.id);
      res.json(rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST / — any authenticated user files a complaint
router.post('/', authenticate, (req, res) => {
  try {
    const { is_anonymous, complainant_name, respondent_name, respondent_role, incident_date, incident_location, description, evidence_description } = req.body;
    if (!respondent_name || !description) return res.status(400).json({ error: 'Respondent name and description are required.' });
    const anonymous = is_anonymous ? 1 : 0;
    const complainant = anonymous ? null : req.user.id;
    const cName = anonymous ? null : (complainant_name || req.user.name);
    const r = db.prepare(`
      INSERT INTO icc_complaints
        (complainant_id, complainant_name, is_anonymous, respondent_name, respondent_role,
         incident_date, incident_location, description, evidence_description)
      VALUES (?,?,?,?,?,?,?,?,?)
    `).run(complainant, cName, anonymous, respondent_name, respondent_role || null,
           incident_date || null, incident_location || null, description, evidence_description || null);
    res.json({ id: r.lastInsertRowid, message: 'Complaint filed with the ICC. All proceedings are strictly confidential.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/acknowledge — admin/hod sets status to acknowledged
router.put('/:id/acknowledge', authenticate, authorize('admin', 'hod'), (req, res) => {
  try {
    db.prepare("UPDATE icc_complaints SET status='acknowledged' WHERE id=?").run(req.params.id);
    res.json({ message: 'Complaint acknowledged.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/status — admin/hod/registrar update status, remarks, action
router.put('/:id/status', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { status, committee_remarks, action_taken, assigned_to } = req.body;
    const resolved_at = (status === 'resolved' || status === 'closed') ? new Date().toISOString() : null;
    db.prepare(`
      UPDATE icc_complaints
      SET status=COALESCE(?,status),
          committee_remarks=COALESCE(?,committee_remarks),
          action_taken=COALESCE(?,action_taken),
          assigned_to=COALESCE(?,assigned_to),
          resolved_at=COALESCE(?,resolved_at)
      WHERE id=?
    `).run(status ?? null, committee_remarks ?? null, action_taken ?? null, assigned_to ?? null, resolved_at, req.params.id);
    res.json({ message: 'Complaint updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /:id — admin only
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM icc_complaints WHERE id=?").run(req.params.id);
    res.json({ message: 'Complaint deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
