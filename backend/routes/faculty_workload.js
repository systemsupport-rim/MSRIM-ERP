const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/summary', authenticate, (req, res) => {
  try {
    const { academic_year, semester } = req.query;
    const ay = academic_year || new Date().getFullYear() + '-' + (new Date().getFullYear() + 1);
    const sem = semester || 1;
    const rows = db.prepare(`
      SELECT fw.faculty_id, u.name as faculty_name, u.email,
        SUM(fw.hours_per_week) as total_hours,
        COUNT(*) as assignments,
        wc.max_hours_per_week
      FROM faculty_workload fw
      JOIN users u ON fw.faculty_id=u.id
      LEFT JOIN workload_config wc ON wc.designation='Assistant Professor'
      WHERE fw.academic_year=? AND fw.semester=?
      GROUP BY fw.faculty_id
      ORDER BY u.name
    `).all(ay, sem);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/my', authenticate, (req, res) => {
  try {
    const { academic_year, semester } = req.query;
    const ay = academic_year || new Date().getFullYear() + '-' + (new Date().getFullYear() + 1);
    const sem = semester || 1;
    const items = db.prepare("SELECT * FROM faculty_workload WHERE faculty_id=? AND academic_year=? AND semester=? ORDER BY workload_type, course_name")
      .all(req.user.id, ay, sem);
    const total = items.reduce((s, i) => s + i.hours_per_week, 0);
    res.json({ items, total });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/faculty/:id', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { academic_year, semester } = req.query;
    const ay = academic_year || new Date().getFullYear() + '-' + (new Date().getFullYear() + 1);
    const sem = semester || 1;
    const items = db.prepare("SELECT * FROM faculty_workload WHERE faculty_id=? AND academic_year=? AND semester=? ORDER BY workload_type, course_name")
      .all(req.params.id, ay, sem);
    const total = items.reduce((s, i) => s + i.hours_per_week, 0);
    const faculty = db.prepare("SELECT id, name, email FROM users WHERE id=?").get(req.params.id);
    res.json({ faculty, items, total });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, authorize('admin', 'hod'), (req, res) => {
  try {
    const { faculty_id, academic_year, semester, course_name, batch, hours_per_week, workload_type } = req.body;
    if (!faculty_id || !course_name || !academic_year || !semester) return res.status(400).json({ error: 'faculty_id, course_name, academic_year, semester required.' });
    const r = db.prepare("INSERT INTO faculty_workload (faculty_id,academic_year,semester,course_name,batch,hours_per_week,workload_type) VALUES (?,?,?,?,?,?,?)")
      .run(faculty_id, academic_year, semester, course_name, batch || null, hours_per_week || 0, workload_type || 'theory');
    res.json({ id: r.lastInsertRowid, message: 'Workload entry added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin', 'hod'), (req, res) => {
  try {
    const { course_name, batch, hours_per_week, workload_type } = req.body;
    db.prepare("UPDATE faculty_workload SET course_name=COALESCE(?,course_name), batch=COALESCE(?,batch), hours_per_week=COALESCE(?,hours_per_week), workload_type=COALESCE(?,workload_type) WHERE id=?")
      .run(course_name ?? null, batch ?? null, hours_per_week ?? null, workload_type ?? null, req.params.id);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin', 'hod'), (req, res) => {
  try {
    db.prepare("DELETE FROM faculty_workload WHERE id=?").run(req.params.id);
    res.json({ message: 'Deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/config', authenticate, authorize('admin'), (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM workload_config ORDER BY max_hours_per_week").all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/config/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    const { max_hours_per_week } = req.body;
    db.prepare("UPDATE workload_config SET max_hours_per_week=?, updated_at=datetime('now') WHERE id=?").run(max_hours_per_week, req.params.id);
    res.json({ message: 'Config updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
