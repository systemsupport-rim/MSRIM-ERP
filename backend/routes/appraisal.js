const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// ── Cycles ───────────────────────────────────────────────────────────────────
router.get('/cycles', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT ac.*, u.name as created_by_name FROM appraisal_cycles ac LEFT JOIN users u ON ac.created_by=u.id ORDER BY ac.created_at DESC").all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/cycles', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const { name, academic_year, start_date, end_date, self_deadline, hod_deadline } = req.body;
    if (!name || !academic_year || !start_date || !end_date) return res.status(400).json({ error: 'name, academic_year, start_date, end_date required.' });
    const r = db.prepare("INSERT INTO appraisal_cycles (name,academic_year,start_date,end_date,self_deadline,hod_deadline,created_by) VALUES (?,?,?,?,?,?,?)")
      .run(name, academic_year, start_date, end_date, self_deadline || null, hod_deadline || null, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Cycle created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/cycles/:id/status', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const { status } = req.body;
    db.prepare("UPDATE appraisal_cycles SET status=? WHERE id=?").run(status, req.params.id);
    // When opening, auto-create pending appraisals for all active faculty
    if (status === 'open') {
      const faculty = db.prepare("SELECT id FROM users WHERE is_active=1 AND role IN ('faculty','hod')").all();
      const ins = db.prepare("INSERT OR IGNORE INTO appraisals (cycle_id,faculty_id) VALUES (?,?)");
      for (const f of faculty) ins.run(req.params.id, f.id);
    }
    res.json({ message: `Cycle status set to ${status}.` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Appraisals ───────────────────────────────────────────────────────────────
router.get('/my', authenticate, (req, res) => {
  try {
    const appraisals = db.prepare(`
      SELECT a.*, ac.name as cycle_name, ac.academic_year, ac.status as cycle_status,
             ac.self_deadline, ac.hod_deadline
      FROM appraisals a JOIN appraisal_cycles ac ON a.cycle_id=ac.id
      WHERE a.faculty_id=? ORDER BY ac.created_at DESC
    `).all(req.user.id);
    res.json(appraisals);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/cycle/:cycle_id', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const appraisals = db.prepare(`
      SELECT a.*, u.name as faculty_name, u.email, u.department
      FROM appraisals a JOIN users u ON a.faculty_id=u.id
      WHERE a.cycle_id=? ORDER BY u.name
    `).all(req.params.cycle_id);
    res.json(appraisals);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/criteria', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM appraisal_criteria WHERE is_active=1 ORDER BY category, id").all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const ap = db.prepare(`
      SELECT a.*, u.name as faculty_name, u.department, ac.name as cycle_name, ac.academic_year
      FROM appraisals a JOIN users u ON a.faculty_id=u.id JOIN appraisal_cycles ac ON a.cycle_id=ac.id
      WHERE a.id=?
    `).get(req.params.id);
    if (!ap) return res.status(404).json({ error: 'Not found.' });
    const isOwn = ap.faculty_id === req.user.id;
    const isAdmin = ['admin', 'registrar', 'hod'].includes(req.user.role);
    if (!isOwn && !isAdmin) return res.status(403).json({ error: 'Forbidden.' });
    const scores = db.prepare(`
      SELECT aps.*, ac.criterion, ac.category, ac.max_score, ac.weight
      FROM appraisal_scores aps JOIN appraisal_criteria ac ON aps.criteria_id=ac.id
      WHERE aps.appraisal_id=? ORDER BY ac.category, ac.id
    `).all(req.params.id);
    const criteria = db.prepare("SELECT * FROM appraisal_criteria WHERE is_active=1 ORDER BY category, id").all();
    res.json({ appraisal: ap, scores, criteria });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Submit self-appraisal scores
router.post('/:id/self-scores', authenticate, (req, res) => {
  try {
    const ap = db.prepare("SELECT * FROM appraisals WHERE id=?").get(req.params.id);
    if (!ap || ap.faculty_id !== req.user.id) return res.status(403).json({ error: 'Forbidden.' });
    const { scores, remarks } = req.body; // scores: [{criteria_id, score, comments}]
    const ins = db.prepare("INSERT OR REPLACE INTO appraisal_scores (appraisal_id,criteria_id,scorer_type,scorer_id,score,comments) VALUES (?,?,?,?,?,?)");
    let total = 0, weighted = 0, wTotal = 0;
    for (const s of scores) {
      ins.run(ap.id, s.criteria_id, 'self', req.user.id, s.score, s.comments || null);
      const crit = db.prepare("SELECT weight, max_score FROM appraisal_criteria WHERE id=?").get(s.criteria_id);
      if (crit) { weighted += (s.score / crit.max_score) * crit.weight * 10; wTotal += crit.weight; }
    }
    const selfScore = wTotal > 0 ? Math.round((weighted / wTotal) * 10) / 10 : 0;
    db.prepare("UPDATE appraisals SET self_score=?, self_remarks=?, status='self_submitted', submitted_at=datetime('now') WHERE id=?")
      .run(selfScore, remarks || null, ap.id);
    res.json({ selfScore, message: 'Self-appraisal submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// HOD review
router.post('/:id/hod-scores', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { scores, remarks } = req.body;
    const ap = db.prepare("SELECT * FROM appraisals WHERE id=?").get(req.params.id);
    if (!ap) return res.status(404).json({ error: 'Not found.' });
    const ins = db.prepare("INSERT OR REPLACE INTO appraisal_scores (appraisal_id,criteria_id,scorer_type,scorer_id,score,comments) VALUES (?,?,?,?,?,?)");
    let weighted = 0, wTotal = 0;
    for (const s of scores) {
      ins.run(ap.id, s.criteria_id, 'hod', req.user.id, s.score, s.comments || null);
      const crit = db.prepare("SELECT weight, max_score FROM appraisal_criteria WHERE id=?").get(s.criteria_id);
      if (crit) { weighted += (s.score / crit.max_score) * crit.weight * 10; wTotal += crit.weight; }
    }
    const hodScore = wTotal > 0 ? Math.round((weighted / wTotal) * 10) / 10 : 0;
    // Final score: 50% self + 50% HOD (or just HOD if no self)
    const finalScore = ap.self_score != null ? Math.round(((ap.self_score + hodScore) / 2) * 10) / 10 : hodScore;
    const grade = finalScore >= 90 ? 'A+' : finalScore >= 80 ? 'A' : finalScore >= 70 ? 'B+' : finalScore >= 60 ? 'B' : 'C';
    db.prepare("UPDATE appraisals SET hod_score=?,hod_remarks=?,final_score=?,grade=?,status='hod_reviewed',reviewed_at=datetime('now') WHERE id=?")
      .run(hodScore, remarks || null, finalScore, grade, ap.id);
    res.json({ hodScore, finalScore, grade, message: 'HOD review submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats/overview', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const cycles = db.prepare("SELECT COUNT(*) as c FROM appraisal_cycles").get().c;
    const open = db.prepare("SELECT COUNT(*) as c FROM appraisal_cycles WHERE status='open'").get().c;
    const pending = db.prepare("SELECT COUNT(*) as c FROM appraisals WHERE status='pending'").get().c;
    const submitted = db.prepare("SELECT COUNT(*) as c FROM appraisals WHERE status='self_submitted'").get().c;
    const completed = db.prepare("SELECT COUNT(*) as c FROM appraisals WHERE status IN ('hod_reviewed','completed')").get().c;
    res.json({ cycles, open, pending, submitted, completed });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
