const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM achievements").get().c;
    const verified = db.prepare("SELECT COUNT(*) as c FROM achievements WHERE status='verified'").get().c;
    const pending = db.prepare("SELECT COUNT(*) as c FROM achievements WHERE status='pending'").get().c;
    const byCategory = db.prepare("SELECT category, COUNT(*) as cnt FROM achievements WHERE status='verified' GROUP BY category ORDER BY cnt DESC").all();
    const byLevel = db.prepare("SELECT level, COUNT(*) as cnt FROM achievements WHERE status='verified' AND level IS NOT NULL GROUP BY level ORDER BY cnt DESC").all();
    res.json({ total, verified, pending, byCategory, byLevel });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin','registrar','hod','placement','faculty'].includes(req.user.role);
    const { status, category, student_id } = req.query;
    let sql = `SELECT a.*, u.name as student_name, u.department, v.name as verified_by_name
      FROM achievements a JOIN users u ON a.student_id=u.id
      LEFT JOIN users v ON a.verified_by=v.id WHERE 1=1`;
    const p = [];
    if (!isAdmin) { sql += ' AND a.student_id=?'; p.push(req.user.id); }
    else if (student_id) { sql += ' AND a.student_id=?'; p.push(student_id); }
    if (status) { sql += ' AND a.status=?'; p.push(status); }
    if (category) { sql += ' AND a.category=?'; p.push(category); }
    sql += ' ORDER BY a.event_date DESC, a.created_at DESC LIMIT 300';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, (req, res) => {
  try {
    const { category, title, event_name, organizer, event_date, level, position, prize_amount, description, evidence_description } = req.body;
    if (!category || !title) return res.status(400).json({ error: 'category and title required.' });
    const r = db.prepare("INSERT INTO achievements (student_id,category,title,event_name,organizer,event_date,level,position,prize_amount,description,evidence_description) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run(req.user.id, category, title, event_name||null, organizer||null, event_date||null, level||null, position||null, prize_amount||null, description||null, evidence_description||null);
    res.json({ id: r.lastInsertRowid, message: 'Achievement submitted for verification.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, (req, res) => {
  try {
    const ach = db.prepare("SELECT * FROM achievements WHERE id=?").get(req.params.id);
    if (!ach) return res.status(404).json({ error: 'Not found.' });
    const isOwn = ach.student_id === req.user.id;
    const isAdmin = ['admin','registrar','hod','placement'].includes(req.user.role);
    if (!isOwn && !isAdmin) return res.status(403).json({ error: 'Forbidden.' });
    if (isOwn && ach.status !== 'pending') return res.status(400).json({ error: 'Cannot edit after submission.' });
    const { title, event_name, organizer, event_date, level, position, description, evidence_description } = req.body;
    db.prepare("UPDATE achievements SET title=COALESCE(?,title),event_name=COALESCE(?,event_name),organizer=COALESCE(?,organizer),event_date=COALESCE(?,event_date),level=COALESCE(?,level),position=COALESCE(?,position),description=COALESCE(?,description),evidence_description=COALESCE(?,evidence_description) WHERE id=?")
      .run(title??null, event_name??null, organizer??null, event_date??null, level??null, position??null, description??null, evidence_description??null, req.params.id);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/verify', authenticate, authorize('admin','registrar','hod','placement','faculty'), (req, res) => {
  try {
    const { status, rejection_reason } = req.body;
    if (!['verified','rejected'].includes(status)) return res.status(400).json({ error: 'status must be verified or rejected.' });
    db.prepare("UPDATE achievements SET status=?,verified_by=?,verified_at=datetime('now'),rejection_reason=? WHERE id=?")
      .run(status, req.user.id, rejection_reason||null, req.params.id);
    res.json({ message: `Achievement ${status}.` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, (req, res) => {
  try {
    const ach = db.prepare("SELECT * FROM achievements WHERE id=?").get(req.params.id);
    if (!ach) return res.status(404).json({ error: 'Not found.' });
    if (ach.student_id !== req.user.id && !['admin','registrar'].includes(req.user.role)) return res.status(403).json({ error: 'Forbidden.' });
    db.prepare("DELETE FROM achievements WHERE id=?").run(req.params.id);
    res.json({ message: 'Deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Leaderboard — top achievers
router.get('/leaderboard', authenticate, (req, res) => {
  try {
    const top = db.prepare(`
      SELECT u.id, u.name, u.department,
        COUNT(*) as total,
        SUM(CASE WHEN a.level='international' THEN 5 WHEN a.level='national' THEN 3 WHEN a.level='state' THEN 2 ELSE 1 END) as points
      FROM achievements a JOIN users u ON a.student_id=u.id
      WHERE a.status='verified'
      GROUP BY u.id ORDER BY points DESC LIMIT 20
    `).all();
    res.json(top);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
