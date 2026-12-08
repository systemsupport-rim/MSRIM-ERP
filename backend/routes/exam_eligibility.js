const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

function getMinPct() {
  const pol = db.prepare("SELECT min_percentage FROM attendance_policy WHERE is_active=1 LIMIT 1").get();
  return pol ? pol.min_percentage : 75;
}

function runCheckForStudent(student_id) {
  const minPct = getMinPct();

  // 1. Attendance average
  const attRow = db.prepare(
    "SELECT AVG(CASE WHEN status='present' THEN 100.0 ELSE 0 END) as pct FROM attendance WHERE student_id=?"
  ).get(student_id);
  const attendance_pct = attRow && attRow.pct != null ? attRow.pct : null;

  // 2. Fees check — benefit of doubt if no payment record at all
  const payRow = db.prepare(
    "SELECT COUNT(*) as c FROM payment_transactions WHERE student_id=? AND status='success'"
  ).get(student_id);
  const hasPayments = db.prepare(
    "SELECT COUNT(*) as total FROM payment_transactions WHERE student_id=?"
  ).get(student_id);
  const fees_cleared = hasPayments.total === 0 ? 1 : (payRow.c > 0 ? 1 : 0);

  // 3. No-dues check
  const ndRow = db.prepare(
    "SELECT overall_status FROM no_dues WHERE student_id=?"
  ).get(student_id);
  const no_dues_cleared = ndRow ? (ndRow.overall_status === 'cleared' ? 1 : 0) : 1; // benefit of doubt if no record

  // 4. Determine eligibility
  const reasons = [];
  if (attendance_pct !== null && attendance_pct < minPct) {
    reasons.push(`Attendance ${attendance_pct.toFixed(1)}% below ${minPct}%`);
  }
  if (!fees_cleared) reasons.push('Fee payment pending');

  const is_eligible = reasons.length === 0 ? 1 : 0;
  const block_reason = reasons.length > 0 ? reasons.join(', ') : null;

  const existing = db.prepare("SELECT id FROM exam_eligibility WHERE student_id=? AND exam_id IS NULL").get(student_id);
  if (existing) {
    db.prepare(`
      UPDATE exam_eligibility
      SET attendance_pct=?, fees_cleared=?, no_dues_cleared=?, is_eligible=?, block_reason=?, checked_at=datetime('now')
      WHERE student_id=? AND exam_id IS NULL
    `).run(attendance_pct, fees_cleared, no_dues_cleared, is_eligible, block_reason, student_id);
  } else {
    db.prepare(`
      INSERT INTO exam_eligibility
        (student_id, exam_id, attendance_pct, fees_cleared, no_dues_cleared, is_eligible, block_reason, checked_at)
      VALUES (?, NULL, ?, ?, ?, ?, ?, datetime('now'))
    `).run(student_id, attendance_pct, fees_cleared, no_dues_cleared, is_eligible, block_reason);
  }

  return { student_id, attendance_pct, fees_cleared, no_dues_cleared, is_eligible, block_reason };
}

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const total    = db.prepare("SELECT COUNT(DISTINCT student_id) as c FROM exam_eligibility").get().c;
    const eligible = db.prepare("SELECT COUNT(*) as c FROM exam_eligibility WHERE is_eligible=1").get().c;
    const inelig   = db.prepare("SELECT COUNT(*) as c FROM exam_eligibility WHERE is_eligible=0").get().c;
    const reasons  = db.prepare(`
      SELECT block_reason, COUNT(*) as cnt FROM exam_eligibility
      WHERE block_reason IS NOT NULL GROUP BY block_reason ORDER BY cnt DESC LIMIT 10
    `).all();
    res.json({ total, eligible, ineligible: inelig, blocked_reasons: reasons });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /my — student's own eligibility
router.get('/my', authenticate, (req, res) => {
  try {
    const minPct = getMinPct();
    const rec = db.prepare(`
      SELECT ee.*, u.name, u.email FROM exam_eligibility ee
      JOIN users u ON ee.student_id = u.id
      WHERE ee.student_id = ? ORDER BY ee.checked_at DESC LIMIT 1
    `).get(req.user.id);
    res.json({ record: rec || null, min_percentage: minPct });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — list all (admin/hod/registrar) or own (student)
router.get('/', authenticate, (req, res) => {
  try {
    if (req.user.role === 'student') {
      const rec = db.prepare(`
        SELECT ee.*, u.name FROM exam_eligibility ee
        JOIN users u ON ee.student_id = u.id WHERE ee.student_id = ?
      `).get(req.user.id);
      return res.json(rec ? [rec] : []);
    }
    const rows = db.prepare(`
      SELECT ee.*, u.name, u.email, u.department FROM exam_eligibility ee
      JOIN users u ON ee.student_id = u.id
      ORDER BY u.name ASC
    `).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /check/:student_id — check one student
router.post('/check/:student_id', authenticate, authorize('admin', 'hod', 'registrar', 'faculty'), (req, res) => {
  try {
    const student_id = parseInt(req.params.student_id);
    const user = db.prepare("SELECT id, role FROM users WHERE id=? AND is_active=1").get(student_id);
    if (!user) return res.status(404).json({ error: 'Student not found.' });
    const result = runCheckForStudent(student_id);
    res.json(result);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /check-all — batch check all active students
router.post('/check-all', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const students = db.prepare("SELECT id FROM users WHERE role='student' AND is_active=1").all();
    let checked = 0, eligible = 0, ineligible = 0;
    students.forEach(s => {
      const r = runCheckForStudent(s.id);
      checked++;
      if (r.is_eligible) eligible++; else ineligible++;
    });
    res.json({ checked, eligible, ineligible });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
