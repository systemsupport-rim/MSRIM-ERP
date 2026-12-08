const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const total       = db.prepare("SELECT COUNT(*) as c FROM scholarships").get().c;
    const applications = db.prepare("SELECT COUNT(*) as c FROM scholarship_applications").get().c;
    const approved    = db.prepare("SELECT COUNT(*) as c FROM scholarship_applications WHERE status='approved' OR status='disbursed'").get().c;
    const disbursed   = db.prepare(`
      SELECT COALESCE(SUM(s.amount),0) as amt
      FROM scholarship_applications sa JOIN scholarships s ON sa.scholarship_id=s.id
      WHERE sa.status='disbursed'
    `).get().amt;
    res.json({ total, applications, approved, totalDisbursed: disbursed });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/my-applications', authenticate, (req, res) => {
  try {
    const apps = db.prepare(`
      SELECT sa.*, s.name as scholarship_name, s.amount, s.type
      FROM scholarship_applications sa JOIN scholarships s ON sa.scholarship_id=s.id
      WHERE sa.student_id=?
      ORDER BY sa.applied_at DESC
    `).all(req.user.id);
    res.json(apps);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar', 'hod'].includes(req.user.role);
    const sql = isAdmin
      ? "SELECT s.*, u.name as created_by_name, (SELECT COUNT(*) FROM scholarship_applications WHERE scholarship_id=s.id) as applicant_count FROM scholarships s LEFT JOIN users u ON s.created_by=u.id ORDER BY s.created_at DESC"
      : "SELECT s.*, (SELECT COUNT(*) FROM scholarship_applications WHERE scholarship_id=s.id) as applicant_count FROM scholarships s WHERE s.status='active' ORDER BY s.deadline ASC";
    res.json(db.prepare(sql).all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, type, amount, eligibility, deadline, total_seats, status } = req.body;
    if (!name || !type || !amount) return res.status(400).json({ error: 'name, type and amount are required.' });
    const r = db.prepare(`
      INSERT INTO scholarships (name,type,amount,eligibility,deadline,total_seats,status,created_by)
      VALUES (?,?,?,?,?,?,?,?)
    `).run(name, type, amount, eligibility || '', deadline || null, total_seats || 0, status || 'active', req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Scholarship created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, type, amount, eligibility, deadline, total_seats, status } = req.body;
    db.prepare(`
      UPDATE scholarships SET name=COALESCE(?,name), type=COALESCE(?,type), amount=COALESCE(?,amount),
        eligibility=COALESCE(?,eligibility), deadline=COALESCE(?,deadline),
        total_seats=COALESCE(?,total_seats), status=COALESCE(?,status)
      WHERE id=?
    `).run(name ?? null, type ?? null, amount ?? null, eligibility ?? null, deadline ?? null, total_seats ?? null, status ?? null, req.params.id);
    res.json({ message: 'Scholarship updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM scholarships WHERE id=?").run(req.params.id);
    res.json({ message: 'Scholarship deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id/applications', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const apps = db.prepare(`
      SELECT sa.*, u.name as student_name, u.email as student_email
      FROM scholarship_applications sa JOIN users u ON sa.student_id=u.id
      WHERE sa.scholarship_id=?
      ORDER BY sa.applied_at DESC
    `).all(req.params.id);
    res.json(apps);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/apply', authenticate, (req, res) => {
  try {
    const { reason } = req.body;
    const scholarship = db.prepare("SELECT * FROM scholarships WHERE id=? AND status='active'").get(req.params.id);
    if (!scholarship) return res.status(404).json({ error: 'Scholarship not available.' });
    const r = db.prepare("INSERT INTO scholarship_applications (scholarship_id,student_id,reason) VALUES (?,?,?)")
      .run(req.params.id, req.user.id, reason || '');
    res.json({ id: r.lastInsertRowid, message: 'Application submitted.' });
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'You have already applied.' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/applications/:id/review', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { status, remarks } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required.' });
    db.prepare(`
      UPDATE scholarship_applications SET status=?, remarks=?, reviewed_at=CURRENT_TIMESTAMP, reviewed_by=? WHERE id=?
    `).run(status, remarks || '', req.user.id, req.params.id);
    res.json({ message: 'Application reviewed.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
