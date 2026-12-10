const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/student/:student_id', authenticate, (req, res) => {
  try {
    const sid = req.params.student_id === 'me' ? req.user.id : parseInt(req.params.student_id);
    const isOwnRecord = sid === req.user.id;
    const isAdmin = ['admin', 'registrar', 'hod', 'faculty'].includes(req.user.role);
    const isParent = req.user.role === 'parent';
    if (!isOwnRecord && !isAdmin && !isParent) return res.status(403).json({ error: 'Forbidden.' });

    const student = db.prepare(`
      SELECT u.id, u.name, u.email, u.department, st.enrollment_number as usn, st.batch_year
      FROM users u LEFT JOIN students st ON st.user_id=u.id
      WHERE u.id=? AND u.role='student'
    `).get(sid);
    if (!student) return res.status(404).json({ error: 'Student not found.' });

    const { academic_year, semester } = req.query;

    // Attendance summary per course — join through students table since attendance.student_id refs students.id
    let attn = [];
    try {
      const studentRow = db.prepare("SELECT id FROM students WHERE user_id=?").get(sid);
      if (studentRow) {
        attn = db.prepare(`
          SELECT course_id, COUNT(*) as total_classes, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) as present_count
          FROM attendance WHERE student_id=? GROUP BY course_id
        `).all(studentRow.id);
      }
    } catch { attn = []; }

    // Marks/grades from results + examinations tables
    let marks = [];
    try {
      const studentRow2 = db.prepare("SELECT id FROM students WHERE user_id=?").get(sid);
      if (studentRow2) {
        marks = db.prepare(`
          SELECT r.marks_obtained, r.grade, e.name as course_name, e.exam_type, e.total_marks
          FROM results r
          LEFT JOIN examinations e ON r.examination_id=e.id
          WHERE r.student_id=? ORDER BY e.name LIMIT 100
        `).all(studentRow2.id);
      }
    } catch { marks = []; }

    // Online exam scores
    let onlineScores = [];
    try {
      onlineScores = db.prepare(`
        SELECT oe.title, oe.subject, oea.score, oe.total_marks, oea.submitted_at, oea.status
        FROM online_exam_attempts oea JOIN online_exams oe ON oea.exam_id=oe.id
        WHERE oea.student_id=? AND oea.status='submitted' ORDER BY oea.submitted_at DESC
      `).all(sid);
    } catch { onlineScores = []; }

    // Calculate overall attendance %
    const totalClasses = attn.reduce((s, a) => s + a.total_classes, 0);
    const totalPresent = attn.reduce((s, a) => s + a.present_count, 0);
    const attendancePct = totalClasses > 0 ? Math.round((totalPresent / totalClasses) * 100) : null;

    // CGPA from marks
    let cgpa = null;
    if (marks.length > 0) {
      const withGpa = marks.filter(m => m.gpa != null);
      if (withGpa.length > 0) cgpa = (withGpa.reduce((s, m) => s + m.gpa, 0) / withGpa.length).toFixed(2);
    }

    res.json({ student, attendance: attn, attendancePct, marks, onlineScores, cgpa, academic_year, semester });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/class-report', authenticate, authorize('admin', 'hod', 'faculty', 'registrar'), (req, res) => {
  try {
    const { department } = req.query;
    let sql = `SELECT u.id, u.name, u.email, u.department, u.batch_year,
      st.enrollment_number as usn,
      (SELECT COUNT(*) FROM attendance a WHERE a.student_id=st.id) as total_classes,
      (SELECT SUM(CASE WHEN a2.status='present' THEN 1 ELSE 0 END) FROM attendance a2 WHERE a2.student_id=st.id) as present_count
      FROM users u
      LEFT JOIN students st ON st.user_id=u.id
      WHERE u.role='student' AND u.status='active'`;
    const p = [];
    if (department) { sql += ' AND u.department=?'; p.push(department); }
    sql += ' ORDER BY u.name LIMIT 300';
    const rows = db.prepare(sql).all(...p);
    const result = rows.map(r => ({
      ...r,
      attendance_pct: r.total_classes > 0 ? Math.round((r.present_count / r.total_classes) * 100) : null
    }));
    res.json(result);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
