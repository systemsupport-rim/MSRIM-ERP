const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM mock_sessions").get().c;
    const upcoming = db.prepare("SELECT COUNT(*) as c FROM mock_sessions WHERE status='scheduled' AND scheduled_at > datetime('now')").get().c;
    const completed = db.prepare("SELECT COUNT(*) as c FROM mock_sessions WHERE status='completed'").get().c;
    const myCount = db.prepare("SELECT COUNT(*) as c FROM mock_registrations WHERE student_id=?").get(req.user.id).c;
    res.json({ total, upcoming, completed, myCount });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Sessions
router.get('/sessions', authenticate, (req, res) => {
  try {
    const { status, type } = req.query;
    let sql = `SELECT ms.*, u.name as organizer_name,
      (SELECT COUNT(*) FROM mock_registrations mr WHERE mr.session_id=ms.id) as registered_count,
      (SELECT COUNT(*) FROM mock_panels mp WHERE mp.session_id=ms.id) as panel_count
      FROM mock_sessions ms LEFT JOIN users u ON ms.organized_by=u.id WHERE 1=1`;
    const p = [];
    if (status) { sql += ' AND ms.status=?'; p.push(status); }
    if (type) { sql += ' AND ms.session_type=?'; p.push(type); }
    sql += ' ORDER BY ms.scheduled_at DESC';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/sessions/:id', authenticate, (req, res) => {
  try {
    const session = db.prepare("SELECT ms.*, u.name as organizer_name FROM mock_sessions ms LEFT JOIN users u ON ms.organized_by=u.id WHERE ms.id=?").get(req.params.id);
    if (!session) return res.status(404).json({ error: 'Not found.' });
    const panels = db.prepare("SELECT * FROM mock_panels WHERE session_id=?").all(req.params.id);
    const registrations = db.prepare(`
      SELECT mr.*, u.name as student_name, u.email, u.department,
        mf.overall as feedback_overall, mf.communication, mf.confidence, mf.subject_knowledge
      FROM mock_registrations mr JOIN users u ON mr.student_id=u.id
      LEFT JOIN mock_feedback mf ON mf.registration_id=mr.id
      WHERE mr.session_id=? ORDER BY u.name
    `).all(req.params.id);
    res.json({ session, panels, registrations });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/sessions', authenticate, authorize('admin','placement','registrar','hod','faculty'), (req, res) => {
  try {
    const { title, session_type, scheduled_at, venue, batch, max_participants, duration_minutes, instructions } = req.body;
    if (!title || !session_type || !scheduled_at) return res.status(400).json({ error: 'title, session_type and scheduled_at required.' });
    const r = db.prepare("INSERT INTO mock_sessions (title,session_type,scheduled_at,venue,batch,max_participants,duration_minutes,instructions,organized_by) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(title, session_type, scheduled_at, venue||null, batch||null, max_participants||30, duration_minutes||30, instructions||null, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Session created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/sessions/:id', authenticate, authorize('admin','placement','registrar','hod','faculty'), (req, res) => {
  try {
    const { title, scheduled_at, venue, status, instructions, duration_minutes } = req.body;
    db.prepare("UPDATE mock_sessions SET title=COALESCE(?,title),scheduled_at=COALESCE(?,scheduled_at),venue=COALESCE(?,venue),status=COALESCE(?,status),instructions=COALESCE(?,instructions),duration_minutes=COALESCE(?,duration_minutes) WHERE id=?")
      .run(title??null, scheduled_at??null, venue??null, status??null, instructions??null, duration_minutes??null, req.params.id);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Panels
router.post('/sessions/:id/panels', authenticate, authorize('admin','placement','registrar','hod','faculty'), (req, res) => {
  try {
    const { panelist_name, panelist_designation, panelist_type, panelist_id } = req.body;
    if (!panelist_name) return res.status(400).json({ error: 'panelist_name required.' });
    const r = db.prepare("INSERT INTO mock_panels (session_id,panelist_id,panelist_name,panelist_designation,panelist_type) VALUES (?,?,?,?,?)")
      .run(req.params.id, panelist_id||null, panelist_name, panelist_designation||null, panelist_type||'faculty');
    res.json({ id: r.lastInsertRowid, message: 'Panelist added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Registrations
router.post('/sessions/:id/register', authenticate, authorize('student'), (req, res) => {
  try {
    const session = db.prepare("SELECT * FROM mock_sessions WHERE id=? AND status='scheduled'").get(req.params.id);
    if (!session) return res.status(400).json({ error: 'Session not available for registration.' });
    const count = db.prepare("SELECT COUNT(*) as c FROM mock_registrations WHERE session_id=?").get(req.params.id).c;
    if (count >= session.max_participants) return res.status(400).json({ error: 'Session is full.' });
    const r = db.prepare("INSERT OR IGNORE INTO mock_registrations (session_id,student_id,slot_time) VALUES (?,?,?)")
      .run(req.params.id, req.user.id, req.body.slot_time||null);
    if (r.changes === 0) return res.status(400).json({ error: 'Already registered.' });
    res.json({ message: 'Registered successfully.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/my-sessions', authenticate, (req, res) => {
  try {
    const list = db.prepare(`
      SELECT mr.*, ms.title, ms.session_type, ms.scheduled_at, ms.venue, ms.duration_minutes,
        mf.overall as feedback_overall, mf.communication, mf.confidence,
        mf.subject_knowledge, mf.problem_solving, mf.presentation,
        mf.strengths, mf.areas_to_improve, mf.remarks
      FROM mock_registrations mr
      JOIN mock_sessions ms ON mr.session_id=ms.id
      LEFT JOIN mock_feedback mf ON mf.registration_id=mr.id
      WHERE mr.student_id=? ORDER BY ms.scheduled_at DESC
    `).all(req.user.id);
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Feedback
router.post('/feedback/:registration_id', authenticate, authorize('admin','placement','faculty','hod'), (req, res) => {
  try {
    const { panel_id, communication, confidence, subject_knowledge, problem_solving, presentation, overall, strengths, areas_to_improve, remarks } = req.body;
    db.prepare("INSERT OR REPLACE INTO mock_feedback (registration_id,panel_id,communication,confidence,subject_knowledge,problem_solving,presentation,overall,strengths,areas_to_improve,remarks) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run(req.params.registration_id, panel_id||null, communication||0, confidence||0, subject_knowledge||0, problem_solving||0, presentation||0, overall||0, strengths||null, areas_to_improve||null, remarks||null);
    db.prepare("UPDATE mock_registrations SET status='completed' WHERE id=?").run(req.params.registration_id);
    res.json({ message: 'Feedback saved.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Avg scores per session
router.get('/sessions/:id/scores', authenticate, (req, res) => {
  try {
    const scores = db.prepare(`
      SELECT mr.student_id, u.name as student_name,
        AVG(mf.communication) as avg_comm, AVG(mf.confidence) as avg_conf,
        AVG(mf.subject_knowledge) as avg_know, AVG(mf.problem_solving) as avg_ps,
        AVG(mf.presentation) as avg_pres, AVG(mf.overall) as avg_overall,
        mr.status
      FROM mock_registrations mr
      JOIN users u ON mr.student_id=u.id
      LEFT JOIN mock_feedback mf ON mf.registration_id=mr.id
      WHERE mr.session_id=?
      GROUP BY mr.student_id ORDER BY avg_overall DESC
    `).all(req.params.id);
    res.json(scores);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
