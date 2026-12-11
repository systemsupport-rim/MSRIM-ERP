const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

const isPlacement = r => ['admin','registrar','placement','hod'].includes(r);

// ── Stats ────────────────────────────────────────────────────────────────────
router.get('/stats', authenticate, (req, res) => {
  try {
    const companies = db.prepare("SELECT COUNT(*) as c FROM internship_companies WHERE is_active=1").get().c;
    const open = db.prepare("SELECT COUNT(*) as c FROM internship_postings WHERE status='open'").get().c;
    const ongoing = db.prepare("SELECT COUNT(*) as c FROM internships WHERE status='ongoing'").get().c;
    const completed = db.prepare("SELECT COUNT(*) as c FROM internships WHERE status='completed'").get().c;
    const applied = db.prepare("SELECT COUNT(*) as c FROM internships WHERE status IN ('applied','shortlisted')").get().c;
    res.json({ companies, open, ongoing, completed, applied });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Companies ────────────────────────────────────────────────────────────────
router.get('/companies', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM internship_companies WHERE is_active=1 ORDER BY name").all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/companies', authenticate, authorize('admin','placement','registrar'), (req, res) => {
  try {
    const { name, sector, location, website, contact_person, contact_email, contact_phone, stipend_min, stipend_max } = req.body;
    if (!name) return res.status(400).json({ error: 'name required.' });
    const r = db.prepare("INSERT INTO internship_companies (name,sector,location,website,contact_person,contact_email,contact_phone,stipend_min,stipend_max) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(name, sector||null, location||null, website||null, contact_person||null, contact_email||null, contact_phone||null, stipend_min||0, stipend_max||0);
    res.json({ id: r.lastInsertRowid, message: 'Company added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Postings ─────────────────────────────────────────────────────────────────
router.get('/postings', authenticate, (req, res) => {
  try {
    const { status } = req.query;
    let sql = `SELECT ip.*, ic.name as company_name, ic.sector, ic.location as company_location,
      (SELECT COUNT(*) FROM internships i WHERE i.posting_id=ip.id) as applicants
      FROM internship_postings ip JOIN internship_companies ic ON ip.company_id=ic.id WHERE 1=1`;
    const p = [];
    if (status) { sql += ' AND ip.status=?'; p.push(status); }
    sql += ' ORDER BY ip.created_at DESC';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/postings', authenticate, authorize('admin','placement','registrar'), (req, res) => {
  try {
    const { company_id, title, description, duration_weeks, stipend, location, start_date, last_apply_date, seats, batch } = req.body;
    if (!company_id || !title) return res.status(400).json({ error: 'company_id and title required.' });
    const r = db.prepare("INSERT INTO internship_postings (company_id,title,description,duration_weeks,stipend,location,start_date,last_apply_date,seats,batch,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run(company_id, title, description||null, duration_weeks||8, stipend||0, location||null, start_date||null, last_apply_date||null, seats||10, batch||null, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Posting created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/postings/:id/status', authenticate, authorize('admin','placement','registrar'), (req, res) => {
  try {
    db.prepare("UPDATE internship_postings SET status=? WHERE id=?").run(req.body.status, req.params.id);
    res.json({ message: 'Status updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Applications / Internship records ────────────────────────────────────────
router.get('/my', authenticate, (req, res) => {
  try {
    const list = db.prepare(`
      SELECT i.*, ip.title as posting_title, ic.name as company_name, ic.sector,
        u.name as mentor_name
      FROM internships i
      LEFT JOIN internship_postings ip ON i.posting_id=ip.id
      LEFT JOIN internship_companies ic ON i.company_id=ic.id
      LEFT JOIN users u ON i.faculty_mentor_id=u.id
      WHERE i.student_id=? ORDER BY i.created_at DESC
    `).all(req.user.id);
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    if (!isPlacement(req.user.role) && req.user.role !== 'faculty') return res.status(403).json({ error: 'Forbidden.' });
    const { status, posting_id } = req.query;
    let sql = `SELECT i.*, u.name as student_name, u.email, u.department,
      ip.title as posting_title, ic.name as company_name,
      fm.name as mentor_name
      FROM internships i
      JOIN users u ON i.student_id=u.id
      LEFT JOIN internship_postings ip ON i.posting_id=ip.id
      LEFT JOIN internship_companies ic ON i.company_id=ic.id
      LEFT JOIN users fm ON i.faculty_mentor_id=fm.id
      WHERE 1=1`;
    const p = [];
    if (status) { sql += ' AND i.status=?'; p.push(status); }
    if (posting_id) { sql += ' AND i.posting_id=?'; p.push(posting_id); }
    if (req.user.role === 'faculty') { sql += ' AND i.faculty_mentor_id=?'; p.push(req.user.id); }
    sql += ' ORDER BY u.name';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/apply', authenticate, authorize('student'), (req, res) => {
  try {
    const { posting_id } = req.body;
    if (!posting_id) return res.status(400).json({ error: 'posting_id required.' });
    const posting = db.prepare("SELECT * FROM internship_postings WHERE id=? AND status='open'").get(posting_id);
    if (!posting) return res.status(400).json({ error: 'Posting not available.' });
    const ic = db.prepare("SELECT * FROM internship_companies WHERE id=?").get(posting.company_id);
    const r = db.prepare("INSERT OR IGNORE INTO internships (posting_id,student_id,company_id,company_name,role,stipend,location,start_date) VALUES (?,?,?,?,?,?,?,?)")
      .run(posting_id, req.user.id, posting.company_id, ic?.name||null, posting.title, posting.stipend, posting.location, posting.start_date);
    if (r.changes === 0) return res.status(400).json({ error: 'Already applied.' });
    res.json({ message: 'Application submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/status', authenticate, (req, res) => {
  try {
    if (!isPlacement(req.user.role)) return res.status(403).json({ error: 'Forbidden.' });
    const { status, faculty_mentor_id, end_date } = req.body;
    db.prepare("UPDATE internships SET status=COALESCE(?,status), faculty_mentor_id=COALESCE(?,faculty_mentor_id), end_date=COALESCE(?,end_date) WHERE id=?")
      .run(status??null, faculty_mentor_id??null, end_date??null, req.params.id);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Weekly Reports ────────────────────────────────────────────────────────────
router.get('/:id/reports', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM internship_reports WHERE internship_id=? ORDER BY week_number").all(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/reports', authenticate, authorize('student'), (req, res) => {
  try {
    const intern = db.prepare("SELECT * FROM internships WHERE id=? AND student_id=?").get(req.params.id, req.user.id);
    if (!intern) return res.status(403).json({ error: 'Forbidden.' });
    const { week_number, tasks_done, learnings, challenges, next_week_plan } = req.body;
    if (!week_number || !tasks_done) return res.status(400).json({ error: 'week_number and tasks_done required.' });
    const r = db.prepare("INSERT OR REPLACE INTO internship_reports (internship_id,week_number,tasks_done,learnings,challenges,next_week_plan) VALUES (?,?,?,?,?,?)")
      .run(req.params.id, week_number, tasks_done, learnings||null, challenges||null, next_week_plan||null);
    res.json({ id: r.lastInsertRowid, message: 'Report submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/reports/:rid/review', authenticate, authorize('faculty','admin','placement'), (req, res) => {
  try {
    const { faculty_remarks, report_status } = req.body;
    db.prepare("UPDATE internship_reports SET faculty_remarks=?,faculty_reviewed_at=datetime('now'),report_status=? WHERE id=?")
      .run(faculty_remarks||null, report_status||'reviewed', req.params.rid);
    res.json({ message: 'Report reviewed.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Evaluations ───────────────────────────────────────────────────────────────
router.post('/:id/evaluation', authenticate, (req, res) => {
  try {
    const { task_completion, communication, initiative, technical_skills, teamwork, overall, strengths, improvements, rehire_recommendation, evaluator_name, evaluator_designation } = req.body;
    db.prepare("INSERT OR REPLACE INTO internship_evaluations (internship_id,task_completion,communication,initiative,technical_skills,teamwork,overall,strengths,improvements,rehire_recommendation,evaluator_name,evaluator_designation) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(req.params.id, task_completion||0, communication||0, initiative||0, technical_skills||0, teamwork||0, overall||0, strengths||null, improvements||null, rehire_recommendation?1:0, evaluator_name||null, evaluator_designation||null);
    // Mark internship completed
    db.prepare("UPDATE internships SET status='completed', completion_certificate_issued=1 WHERE id=?").run(req.params.id);
    res.json({ message: 'Evaluation submitted. Certificate issued.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id/evaluation', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM internship_evaluations WHERE internship_id=?").get(req.params.id) || null);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
