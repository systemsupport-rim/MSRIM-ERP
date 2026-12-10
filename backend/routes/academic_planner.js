const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, (req, res) => {
  try {
    const { academic_year, semester, event_type } = req.query;
    let sql = "SELECT ap.*, u.name as created_by_name FROM academic_plan ap LEFT JOIN users u ON ap.created_by=u.id WHERE 1=1";
    const p = [];
    if (academic_year) { sql += ' AND ap.academic_year=?'; p.push(academic_year); }
    if (semester) { sql += ' AND ap.semester=?'; p.push(semester); }
    if (event_type) { sql += ' AND ap.event_type=?'; p.push(event_type); }
    sql += ' ORDER BY ap.start_date ASC';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM academic_plan").get().c;
    const holidays = db.prepare("SELECT COUNT(*) as c FROM academic_plan WHERE is_holiday=1").get().c;
    const upcoming = db.prepare("SELECT COUNT(*) as c FROM academic_plan WHERE start_date >= date('now')").get().c;
    const years = db.prepare("SELECT DISTINCT academic_year FROM academic_plan ORDER BY academic_year DESC LIMIT 10").all();
    res.json({ total, holidays, upcoming, years: years.map(r => r.academic_year) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const { academic_year, semester, event_name, event_type, start_date, end_date, description, is_holiday } = req.body;
    if (!academic_year || !event_name || !start_date) return res.status(400).json({ error: 'academic_year, event_name and start_date required.' });
    const r = db.prepare("INSERT INTO academic_plan (academic_year,semester,event_name,event_type,start_date,end_date,description,is_holiday,created_by) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(academic_year, semester || 1, event_name, event_type || 'general', start_date, end_date || null, description || null, is_holiday ? 1 : 0, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Event added to academic plan.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const { event_name, event_type, start_date, end_date, description, is_holiday } = req.body;
    db.prepare("UPDATE academic_plan SET event_name=COALESCE(?,event_name), event_type=COALESCE(?,event_type), start_date=COALESCE(?,start_date), end_date=COALESCE(?,end_date), description=COALESCE(?,description), is_holiday=COALESCE(?,is_holiday) WHERE id=?")
      .run(event_name ?? null, event_type ?? null, start_date ?? null, end_date ?? null, description ?? null, is_holiday != null ? (is_holiday ? 1 : 0) : null, req.params.id);
    res.json({ message: 'Event updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare("DELETE FROM academic_plan WHERE id=?").run(req.params.id);
    res.json({ message: 'Event deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
