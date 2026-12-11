const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const todayVisits = db.prepare("SELECT COUNT(*) as c FROM medical_visits WHERE DATE(visit_date)=?").get(today).c;
    const totalPatients = db.prepare("SELECT COUNT(*) as c FROM medical_visits").get().c;
    const lowStock = db.prepare("SELECT COUNT(*) as c FROM medical_stock WHERE quantity <= reorder_level").get().c;
    const records = db.prepare("SELECT COUNT(*) as c FROM health_records").get().c;
    res.json({ todayVisits, totalPatients, lowStock, records });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Health records
router.get('/records', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar', 'hod'].includes(req.user.role);
    if (!isAdmin) {
      const r = db.prepare("SELECT * FROM health_records WHERE student_id=?").get(req.user.id);
      return res.json(r || null);
    }
    const records = db.prepare(`
      SELECT hr.*, u.name as student_name, u.email
      FROM health_records hr JOIN users u ON hr.student_id=u.id
      ORDER BY hr.updated_at DESC
    `).all();
    res.json(records);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/records', authenticate, (req, res) => {
  try {
    const { student_id, blood_group, allergies, chronic_conditions, emergency_contact, emergency_phone, insurance_number } = req.body;
    const sid = student_id || req.user.id;
    const existing = db.prepare("SELECT id FROM health_records WHERE student_id=?").get(sid);
    if (existing) {
      db.prepare("UPDATE health_records SET blood_group=?,allergies=?,chronic_conditions=?,emergency_contact=?,emergency_phone=?,insurance_number=?,updated_at=datetime('now') WHERE student_id=?")
        .run(blood_group, allergies, chronic_conditions, emergency_contact, emergency_phone, insurance_number, sid);
      return res.json({ message: 'Health record updated.' });
    }
    db.prepare("INSERT INTO health_records (student_id,blood_group,allergies,chronic_conditions,emergency_contact,emergency_phone,insurance_number) VALUES (?,?,?,?,?,?,?)")
      .run(sid, blood_group, allergies, chronic_conditions, emergency_contact, emergency_phone, insurance_number);
    res.json({ message: 'Health record created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Medical visits
router.get('/visits', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar'].includes(req.user.role);
    const { date, status } = req.query;
    let sql = `SELECT mv.*, u.name as patient_name FROM medical_visits mv LEFT JOIN users u ON mv.patient_id=u.id WHERE 1=1`;
    const p = [];
    if (!isAdmin) { sql += ' AND mv.patient_id=?'; p.push(req.user.id); }
    if (date) { sql += ' AND DATE(mv.visit_date)=?'; p.push(date); }
    if (status) { sql += ' AND mv.status=?'; p.push(status); }
    sql += ' ORDER BY mv.created_at DESC LIMIT 300';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/visits', authenticate, (req, res) => {
  try {
    const { patient_id, patient_type, symptoms, diagnosis, prescription, doctor_name, referred_to, follow_up_date, status } = req.body;
    const pid = patient_id || req.user.id;
    const r = db.prepare("INSERT INTO medical_visits (patient_id,patient_type,symptoms,diagnosis,prescription,doctor_name,referred_to,follow_up_date,status) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(pid, patient_type || 'student', symptoms, diagnosis, prescription, doctor_name, referred_to, follow_up_date, status || 'completed');
    res.json({ id: r.lastInsertRowid, message: 'Visit recorded.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/visits/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { diagnosis, prescription, doctor_name, referred_to, follow_up_date, status } = req.body;
    db.prepare("UPDATE medical_visits SET diagnosis=COALESCE(?,diagnosis), prescription=COALESCE(?,prescription), doctor_name=COALESCE(?,doctor_name), referred_to=COALESCE(?,referred_to), follow_up_date=COALESCE(?,follow_up_date), status=COALESCE(?,status) WHERE id=?")
      .run(diagnosis ?? null, prescription ?? null, doctor_name ?? null, referred_to ?? null, follow_up_date ?? null, status ?? null, req.params.id);
    res.json({ message: 'Visit updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Medical stock
router.get('/stock', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM medical_stock ORDER BY category, medicine_name").all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/stock', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { medicine_name, category, quantity, unit, expiry_date, reorder_level } = req.body;
    if (!medicine_name) return res.status(400).json({ error: 'medicine_name required.' });
    const r = db.prepare("INSERT INTO medical_stock (medicine_name,category,quantity,unit,expiry_date,reorder_level) VALUES (?,?,?,?,?,?)")
      .run(medicine_name, category || 'general', quantity || 0, unit || 'tablets', expiry_date, reorder_level || 10);
    res.json({ id: r.lastInsertRowid, message: 'Stock added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/stock/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { quantity, expiry_date, reorder_level } = req.body;
    db.prepare("UPDATE medical_stock SET quantity=COALESCE(?,quantity), expiry_date=COALESCE(?,expiry_date), reorder_level=COALESCE(?,reorder_level) WHERE id=?")
      .run(quantity ?? null, expiry_date ?? null, reorder_level ?? null, req.params.id);
    res.json({ message: 'Stock updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/visits/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare('DELETE FROM medical_visits WHERE id=?').run(req.params.id);
    res.json({ message: 'Visit deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/stock/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare('DELETE FROM medical_stock WHERE id=?').run(req.params.id);
    res.json({ message: 'Stock item deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
