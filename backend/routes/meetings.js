const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, (req, res) => {
  try {
    const { status, type } = req.query;
    let sql = `SELECT m.*, u.name as organizer_name FROM meetings m LEFT JOIN users u ON m.organized_by=u.id WHERE 1=1`;
    const p = [];
    if (status) { sql += ' AND m.status=?'; p.push(status); }
    if (type) { sql += ' AND m.meeting_type=?'; p.push(type); }
    sql += ' ORDER BY m.scheduled_at DESC LIMIT 200';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM meetings").get().c;
    const upcoming = db.prepare("SELECT COUNT(*) as c FROM meetings WHERE status='scheduled' AND scheduled_at > datetime('now')").get().c;
    const completed = db.prepare("SELECT COUNT(*) as c FROM meetings WHERE status='completed'").get().c;
    const actions = db.prepare("SELECT COUNT(*) as c FROM meeting_action_items WHERE status='open'").get().c;
    res.json({ total, upcoming, completed, openActions: actions });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const meeting = db.prepare(`SELECT m.*, u.name as organizer_name FROM meetings m LEFT JOIN users u ON m.organized_by=u.id WHERE m.id=?`).get(req.params.id);
    if (!meeting) return res.status(404).json({ error: 'Not found.' });
    const attendees = db.prepare(`
      SELECT ma.*, u.name as user_name, u.role FROM meeting_attendees ma LEFT JOIN users u ON ma.user_id=u.id WHERE ma.meeting_id=?
    `).all(req.params.id);
    const actions = db.prepare("SELECT * FROM meeting_action_items WHERE meeting_id=? ORDER BY created_at").all(req.params.id);
    res.json({ meeting, attendees, actions });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, (req, res) => {
  try {
    const { title, committee, meeting_type, scheduled_at, venue, agenda } = req.body;
    if (!title || !scheduled_at) return res.status(400).json({ error: 'title and scheduled_at required.' });
    const r = db.prepare("INSERT INTO meetings (title,committee,meeting_type,scheduled_at,venue,agenda,organized_by) VALUES (?,?,?,?,?,?,?)")
      .run(title, committee || null, meeting_type || 'general', scheduled_at, venue || null, agenda || null, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Meeting created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, (req, res) => {
  try {
    const { title, committee, meeting_type, scheduled_at, venue, agenda, minutes, status } = req.body;
    db.prepare("UPDATE meetings SET title=COALESCE(?,title), committee=COALESCE(?,committee), meeting_type=COALESCE(?,meeting_type), scheduled_at=COALESCE(?,scheduled_at), venue=COALESCE(?,venue), agenda=COALESCE(?,agenda), minutes=COALESCE(?,minutes), status=COALESCE(?,status) WHERE id=?")
      .run(title ?? null, committee ?? null, meeting_type ?? null, scheduled_at ?? null, venue ?? null, agenda ?? null, minutes ?? null, status ?? null, req.params.id);
    res.json({ message: 'Meeting updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare("DELETE FROM meeting_action_items WHERE meeting_id=?").run(req.params.id);
    db.prepare("DELETE FROM meeting_attendees WHERE meeting_id=?").run(req.params.id);
    db.prepare("DELETE FROM meetings WHERE id=?").run(req.params.id);
    res.json({ message: 'Deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Attendees
router.post('/:id/attendees', authenticate, (req, res) => {
  try {
    const { user_id, name, designation } = req.body;
    db.prepare("INSERT OR IGNORE INTO meeting_attendees (meeting_id,user_id,name,designation) VALUES (?,?,?,?)")
      .run(req.params.id, user_id || null, name || null, designation || null);
    res.json({ message: 'Attendee added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/attendees/:aid', authenticate, (req, res) => {
  try {
    const { attendance_status } = req.body;
    db.prepare("UPDATE meeting_attendees SET attendance_status=? WHERE id=? AND meeting_id=?")
      .run(attendance_status, req.params.aid, req.params.id);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Action items
router.post('/:id/actions', authenticate, (req, res) => {
  try {
    const { action, assigned_to_name, due_date } = req.body;
    if (!action) return res.status(400).json({ error: 'action required.' });
    const r = db.prepare("INSERT INTO meeting_action_items (meeting_id,action,assigned_to_name,due_date) VALUES (?,?,?,?)")
      .run(req.params.id, action, assigned_to_name || null, due_date || null);
    res.json({ id: r.lastInsertRowid, message: 'Action item added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/actions/:aid', authenticate, (req, res) => {
  try {
    const { status } = req.body;
    db.prepare("UPDATE meeting_action_items SET status=? WHERE id=?").run(status, req.params.aid);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
