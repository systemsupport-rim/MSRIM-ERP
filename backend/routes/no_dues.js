const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

const DEPT_COLUMNS = {
  library: 'library_status',
  fees:    'fees_status',
  hostel:  'hostel_status',
  lab:     'lab_status',
  sports:  'sports_status',
};
const DEPT_REMARKS = {
  library: 'library_remarks',
  fees:    'fees_remarks',
  hostel:  'hostel_remarks',
  lab:     'lab_remarks',
  sports:  'sports_remarks',
};

function ensureRecord(student_id) {
  const existing = db.prepare("SELECT id FROM no_dues WHERE student_id=?").get(student_id);
  if (!existing) {
    db.prepare(`
      INSERT INTO no_dues (student_id) VALUES (?)
    `).run(student_id);
  }
}

function checkAndSetOverall(student_id) {
  const rec = db.prepare("SELECT library_status, fees_status, hostel_status, lab_status, sports_status FROM no_dues WHERE student_id=?").get(student_id);
  if (!rec) return;
  const allCleared = ['library_status', 'fees_status', 'hostel_status', 'lab_status', 'sports_status']
    .every(col => rec[col] === 'cleared' || rec[col] === 'na');
  if (allCleared) {
    db.prepare("UPDATE no_dues SET overall_status='cleared', cleared_at=datetime('now'), updated_at=datetime('now') WHERE student_id=?").run(student_id);
  } else {
    db.prepare("UPDATE no_dues SET overall_status='pending', updated_at=datetime('now') WHERE student_id=?").run(student_id);
  }
}

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'registrar', 'hod', 'librarian', 'accounts'), (req, res) => {
  try {
    const total   = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='student' AND is_active=1").get().c;
    const cleared = db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE overall_status='cleared'").get().c;
    const pending = db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE overall_status='pending'").get().c;
    const by_dept = {
      library: db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE library_status='cleared'").get().c,
      fees:    db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE fees_status='cleared'").get().c,
      hostel:  db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE hostel_status='cleared'").get().c,
      lab:     db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE lab_status='cleared'").get().c,
      sports:  db.prepare("SELECT COUNT(*) as c FROM no_dues WHERE sports_status='cleared'").get().c,
    };
    res.json({ total, cleared, pending, by_dept });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /my — student's own record (auto-create)
router.get('/my', authenticate, (req, res) => {
  try {
    ensureRecord(req.user.id);
    const rec = db.prepare("SELECT nd.*, u.name, u.email, u.department FROM no_dues nd JOIN users u ON nd.student_id=u.id WHERE nd.student_id=?").get(req.user.id);
    res.json(rec);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /clearance-certificate/:student_id
router.get('/clearance-certificate/:student_id', authenticate, (req, res) => {
  try {
    const sid = parseInt(req.params.student_id);
    if (req.user.role === 'student' && req.user.id !== sid) return res.status(403).json({ error: 'Access denied.' });
    const rec = db.prepare("SELECT nd.*, u.name, u.email, u.department, u.email FROM no_dues nd JOIN users u ON nd.student_id=u.id WHERE nd.student_id=?").get(sid);
    if (!rec) return res.status(404).json({ error: 'Record not found.' });
    res.json(rec);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — admin sees all; student sees own
router.get('/', authenticate, (req, res) => {
  try {
    if (req.user.role === 'student') {
      ensureRecord(req.user.id);
      const rec = db.prepare("SELECT nd.*, u.name, u.email, u.department FROM no_dues nd JOIN users u ON nd.student_id=u.id WHERE nd.student_id=?").get(req.user.id);
      return res.json(rec ? [rec] : []);
    }
    const rows = db.prepare("SELECT nd.*, u.name, u.email, u.department, u.email FROM no_dues nd JOIN users u ON nd.student_id=u.id ORDER BY u.name ASC").all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:student_id/update — dept-specific update
router.put('/:student_id/update', authenticate, (req, res) => {
  try {
    const { department, status, remarks } = req.body;
    const sid = parseInt(req.params.student_id);
    if (!department || !status) return res.status(400).json({ error: 'department and status are required.' });

    // Role-based access per department
    const allowed = {
      library: ['librarian', 'admin'],
      fees:    ['accounts', 'admin'],
      hostel:  ['admin', 'registrar'],
      lab:     ['faculty', 'hod', 'admin'],
      sports:  ['admin'],
    };
    const col = DEPT_COLUMNS[department];
    const remCol = DEPT_REMARKS[department];
    if (!col) return res.status(400).json({ error: 'Invalid department.' });
    if (!allowed[department].includes(req.user.role)) return res.status(403).json({ error: 'Not authorized for this department.' });

    ensureRecord(sid);
    db.prepare(`UPDATE no_dues SET ${col}=?, ${remCol}=?, updated_at=datetime('now') WHERE student_id=?`).run(status, remarks || null, sid);
    checkAndSetOverall(sid);
    res.json({ message: 'No-dues record updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /init-all — admin initializes records for all students
router.post('/init-all', authenticate, authorize('admin'), (req, res) => {
  try {
    const students = db.prepare("SELECT id FROM users WHERE role='student' AND is_active=1").all();
    let created = 0;
    students.forEach(s => {
      const exists = db.prepare("SELECT id FROM no_dues WHERE student_id=?").get(s.id);
      if (!exists) {
        db.prepare("INSERT INTO no_dues (student_id) VALUES (?)").run(s.id);
        created++;
      }
    });
    res.json({ message: `Initialized ${created} new records.`, total: students.length, created });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
