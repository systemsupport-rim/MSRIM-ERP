const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'registrar', 'accounts'), (req, res) => {
  try {
    const total_waivers   = db.prepare("SELECT COUNT(*) as c FROM fee_waivers").get().c;
    const active_waivers  = db.prepare("SELECT COUNT(*) as c FROM fee_waivers WHERE is_active=1").get().c;
    const total_apps      = db.prepare("SELECT COUNT(*) as c FROM fee_waiver_applications").get().c;
    const approved_apps   = db.prepare("SELECT COUNT(*) as c FROM fee_waiver_applications WHERE status='approved'").get().c;
    res.json({ total_waivers, active_waivers, total_applications: total_apps, approved_applications: approved_apps });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /my-applications — student's own applications
router.get('/my-applications', authenticate, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT fwa.*, fw.name as waiver_name, fw.waiver_type, fw.waiver_value,
             u.name as approved_by_name
      FROM fee_waiver_applications fwa
      JOIN fee_waivers fw ON fwa.waiver_id = fw.id
      LEFT JOIN users u ON fwa.approved_by = u.id
      WHERE fwa.student_id = ?
      ORDER BY fwa.applied_at DESC
    `).all(req.user.id);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /applications — admin/registrar/accounts sees all applications
router.get('/applications', authenticate, authorize('admin', 'registrar', 'accounts', 'hod'), (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT fwa.*, fw.name as waiver_name, fw.waiver_type, fw.waiver_value,
             s.name as student_name, s.email as student_email,
             a.name as approved_by_name
      FROM fee_waiver_applications fwa
      JOIN fee_waivers fw ON fwa.waiver_id = fw.id
      JOIN users s ON fwa.student_id = s.id
      LEFT JOIN users a ON fwa.approved_by = a.id
      ORDER BY fwa.applied_at DESC
    `).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /applications/:id/review — admin reviews application (3 segments, no route conflict)
router.put('/applications/:id/review', authenticate, authorize('admin', 'registrar', 'accounts'), (req, res) => {
  try {
    const { status, remarks } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    const app = db.prepare("SELECT id FROM fee_waiver_applications WHERE id=?").get(req.params.id);
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    db.prepare(`
      UPDATE fee_waiver_applications SET status=?, remarks=?, approved_by=? WHERE id=?
    `).run(status, remarks || null, req.user.id, req.params.id);
    res.json({ message: `Application ${status}.` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — list waivers
router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar', 'accounts', 'hod'].includes(req.user.role);
    const query = isAdmin
      ? "SELECT fw.*, u.name as created_by_name FROM fee_waivers fw LEFT JOIN users u ON fw.created_by=u.id ORDER BY fw.created_at DESC"
      : "SELECT fw.*, u.name as created_by_name FROM fee_waivers fw LEFT JOIN users u ON fw.created_by=u.id WHERE fw.is_active=1 ORDER BY fw.name ASC";
    res.json(db.prepare(query).all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST / — create waiver
router.post('/', authenticate, authorize('admin', 'registrar', 'accounts'), (req, res) => {
  try {
    const { name, waiver_type, waiver_value, condition_type, condition_value, applicable_to } = req.body;
    if (!name || !waiver_type || !waiver_value) return res.status(400).json({ error: 'name, waiver_type and waiver_value are required.' });
    const r = db.prepare(`
      INSERT INTO fee_waivers (name, waiver_type, waiver_value, condition_type, condition_value, applicable_to, created_by)
      VALUES (?,?,?,?,?,?,?)
    `).run(name, waiver_type, waiver_value, condition_type || 'manual', condition_value || null, applicable_to || 'all', req.user.id);
    res.status(201).json({ id: r.lastInsertRowid, message: 'Waiver created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id — update waiver
router.put('/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, waiver_type, waiver_value, condition_type, condition_value, applicable_to, is_active } = req.body;
    const w = db.prepare("SELECT id FROM fee_waivers WHERE id=?").get(req.params.id);
    if (!w) return res.status(404).json({ error: 'Waiver not found.' });
    db.prepare(`
      UPDATE fee_waivers SET name=?, waiver_type=?, waiver_value=?, condition_type=?,
        condition_value=?, applicable_to=?, is_active=? WHERE id=?
    `).run(name, waiver_type, waiver_value, condition_type, condition_value, applicable_to, is_active ?? 1, req.params.id);
    res.json({ message: 'Waiver updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /:id — deactivate waiver
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    const w = db.prepare("SELECT id FROM fee_waivers WHERE id=?").get(req.params.id);
    if (!w) return res.status(404).json({ error: 'Waiver not found.' });
    db.prepare("UPDATE fee_waivers SET is_active=0 WHERE id=?").run(req.params.id);
    res.json({ message: 'Waiver deactivated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /:id/apply — student applies for waiver
router.post('/:id/apply', authenticate, (req, res) => {
  try {
    const waiver_id = parseInt(req.params.id);
    const w = db.prepare("SELECT id FROM fee_waivers WHERE id=? AND is_active=1").get(waiver_id);
    if (!w) return res.status(404).json({ error: 'Waiver not found or inactive.' });
    const existing = db.prepare("SELECT id FROM fee_waiver_applications WHERE waiver_id=? AND student_id=?").get(waiver_id, req.user.id);
    if (existing) return res.status(409).json({ error: 'You have already applied for this waiver.' });
    const r = db.prepare(`
      INSERT INTO fee_waiver_applications (waiver_id, student_id) VALUES (?,?)
    `).run(waiver_id, req.user.id);
    res.status(201).json({ id: r.lastInsertRowid, message: 'Application submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
