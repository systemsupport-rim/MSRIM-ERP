const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

function genBadge() {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = db.prepare("SELECT COUNT(*) as c FROM visitors WHERE DATE(check_in)=date('now')").get().c;
  return `VIS-${today}-${String(count + 1).padStart(3, '0')}`;
}

router.get('/stats', authenticate, (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const todayIn = db.prepare("SELECT COUNT(*) as c FROM visitors WHERE DATE(check_in)=?").get(today).c;
    const insideNow = db.prepare("SELECT COUNT(*) as c FROM visitors WHERE status='checked_in'").get().c;
    const totalVisits = db.prepare("SELECT COUNT(*) as c FROM visitors").get().c;
    const expected = db.prepare("SELECT COUNT(*) as c FROM visitors WHERE status='expected' AND DATE(expected_date)=?").get(today).c;
    res.json({ todayIn, insideNow, totalVisits, expected });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const { date, status, q } = req.query;
    let sql = "SELECT v.*, u.name as host_name_resolved FROM visitors v LEFT JOIN users u ON v.host_id=u.id WHERE 1=1";
    const p = [];
    if (date) { sql += ' AND DATE(v.check_in)=?'; p.push(date); }
    if (status) { sql += ' AND v.status=?'; p.push(status); }
    if (q) { sql += ' AND (v.visitor_name LIKE ? OR v.mobile LIKE ? OR v.badge_number LIKE ?)'; p.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY v.check_in DESC LIMIT 300';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Check in a visitor
router.post('/checkin', authenticate, (req, res) => {
  try {
    const { visitor_name, mobile, organization, purpose, host_id, host_name, host_department, vehicle_number, id_type, id_number, remarks } = req.body;
    if (!visitor_name || !mobile || !purpose) return res.status(400).json({ error: 'visitor_name, mobile and purpose required.' });
    const badge_number = genBadge();
    const r = db.prepare("INSERT INTO visitors (visitor_name,mobile,organization,purpose,host_id,host_name,host_department,vehicle_number,badge_number,id_type,id_number,remarks,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'checked_in')")
      .run(visitor_name, mobile, organization || null, purpose, host_id || null, host_name || null, host_department || null, vehicle_number || null, badge_number, id_type || null, id_number || null, remarks || null);
    res.json({ id: r.lastInsertRowid, badge_number, message: `Visitor checked in. Badge: ${badge_number}` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Pre-register expected visitor
router.post('/pre-register', authenticate, (req, res) => {
  try {
    const { visitor_name, mobile, organization, purpose, host_id, host_name, expected_date } = req.body;
    if (!visitor_name || !mobile || !purpose) return res.status(400).json({ error: 'visitor_name, mobile and purpose required.' });
    const r = db.prepare("INSERT INTO visitors (visitor_name,mobile,organization,purpose,host_id,host_name,expected_date,status) VALUES (?,?,?,?,?,?,?,'expected')")
      .run(visitor_name, mobile, organization || null, purpose, host_id || null, host_name || null, expected_date || null);
    res.json({ id: r.lastInsertRowid, message: 'Visitor pre-registered.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Check out
router.put('/:id/checkout', authenticate, (req, res) => {
  try {
    db.prepare("UPDATE visitors SET status='checked_out', check_out=datetime('now') WHERE id=? AND status='checked_in'").run(req.params.id);
    res.json({ message: 'Visitor checked out.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Convert expected → check in
router.put('/:id/arrive', authenticate, (req, res) => {
  try {
    const badge_number = genBadge();
    db.prepare("UPDATE visitors SET status='checked_in', check_in=datetime('now'), badge_number=? WHERE id=? AND status='expected'").run(badge_number, req.params.id);
    res.json({ badge_number, message: 'Visitor checked in.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/today', authenticate, (req, res) => {
  try {
    const list = db.prepare(`
      SELECT v.*, u.name as host_name_resolved FROM visitors v LEFT JOIN users u ON v.host_id=u.id
      WHERE DATE(v.check_in)=date('now') OR (v.status='expected' AND DATE(v.expected_date)=date('now'))
      ORDER BY v.check_in DESC
    `).all();
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/hosts', authenticate, (req, res) => {
  try {
    const { q } = req.query;
    let sql = "SELECT id, name, role, department FROM users WHERE is_active=1";
    const p = [];
    if (q) { sql += " AND (name LIKE ? OR email LIKE ?)"; p.push(`%${q}%`, `%${q}%`); }
    sql += " ORDER BY name LIMIT 50";
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin','registrar'), (req, res) => {
  try {
    const { visitor_name, mobile, organization, purpose, host_name, host_department, remarks } = req.body;
    db.prepare(`UPDATE visitors SET visitor_name=COALESCE(?,visitor_name), mobile=COALESCE(?,mobile),
      organization=COALESCE(?,organization), purpose=COALESCE(?,purpose),
      host_name=COALESCE(?,host_name), host_department=COALESCE(?,host_department),
      remarks=COALESCE(?,remarks) WHERE id=?`)
      .run(visitor_name??null, mobile??null, organization??null, purpose??null,
           host_name??null, host_department??null, remarks??null, req.params.id);
    res.json({ message: 'Visitor record updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin','registrar'), (req, res) => {
  try {
    db.prepare('DELETE FROM visitors WHERE id=?').run(req.params.id);
    res.json({ message: 'Visitor record deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
