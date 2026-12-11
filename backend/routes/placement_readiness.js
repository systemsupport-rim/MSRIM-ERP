const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Weights (must sum to 100)
const W = { cgpa: 25, attendance: 20, mock: 25, skills: 15, achievements: 10, internship: 5 };

function computeScore(studentUserId) {
  try {
    // 1. CGPA score (from results table via students)
    let cgpa_score = 0;
    try {
      const st = db.prepare("SELECT id FROM students WHERE user_id=?").get(studentUserId);
      if (st) {
        const r = db.prepare("SELECT AVG(CAST(grade AS REAL)) as avg_grade FROM results WHERE student_id=? AND grade IS NOT NULL").get(st.id);
        // If grade is letter, skip; if numeric, use it
        const marksRow = db.prepare("SELECT AVG(marks_obtained*100.0/NULLIF(total_marks,0)) as pct FROM results r JOIN examinations e ON r.examination_id=e.id WHERE r.student_id=?").get(st.id);
        const pct = marksRow?.pct || 0;
        cgpa_score = Math.min(100, Math.round(pct));
      }
    } catch { cgpa_score = 0; }

    // 2. Attendance score (from attendance table via students)
    let attendance_score = 0;
    try {
      const st = db.prepare("SELECT id FROM students WHERE user_id=?").get(studentUserId);
      if (st) {
        const att = db.prepare("SELECT COUNT(*) as total, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) as present FROM attendance WHERE student_id=?").get(st.id);
        const pct = att.total > 0 ? (att.present / att.total) * 100 : 0;
        attendance_score = Math.min(100, Math.round(pct));
      }
    } catch { attendance_score = 0; }

    // 3. Mock interview score
    let mock_score = 0;
    try {
      const avg = db.prepare(`
        SELECT AVG(mf.overall)*10 as score
        FROM mock_feedback mf
        JOIN mock_registrations mr ON mf.registration_id=mr.id
        WHERE mr.student_id=? AND mf.overall > 0
      `).get(studentUserId);
      mock_score = Math.min(100, Math.round(avg?.score || 0));
    } catch { mock_score = 0; }

    // 4. Skills score (count of skills, max 100 at 10 skills)
    let skills_score = 0;
    try {
      const st = db.prepare("SELECT id FROM students WHERE user_id=?").get(studentUserId);
      if (st) {
        const cnt = db.prepare("SELECT COUNT(*) as c FROM student_skills WHERE student_id=?").get(st.id).c;
        const certCnt = db.prepare("SELECT COUNT(*) as c FROM student_certifications WHERE student_id=?").get(st.id).c;
        skills_score = Math.min(100, (cnt * 8) + (certCnt * 10));
      }
    } catch { skills_score = 0; }

    // 5. Achievement score (points from verified achievements)
    let achievement_score = 0;
    try {
      const ach = db.prepare(`
        SELECT SUM(CASE WHEN level='international' THEN 20 WHEN level='national' THEN 15 WHEN level='state' THEN 10 ELSE 5 END) as pts
        FROM achievements WHERE student_id=? AND status='verified'
      `).get(studentUserId);
      achievement_score = Math.min(100, ach?.pts || 0);
    } catch { achievement_score = 0; }

    // 6. Internship score (completed = 100, ongoing = 60, confirmed = 30)
    let internship_score = 0;
    try {
      const intern = db.prepare("SELECT status FROM internships WHERE student_id=? ORDER BY created_at DESC LIMIT 1").get(studentUserId);
      if (intern) {
        internship_score = intern.status === 'completed' ? 100 : intern.status === 'ongoing' ? 60 : intern.status === 'confirmed' ? 30 : 10;
      }
    } catch { internship_score = 0; }

    // Weighted overall
    const overall = Math.round(
      (cgpa_score * W.cgpa + attendance_score * W.attendance + mock_score * W.mock +
       skills_score * W.skills + achievement_score * W.achievements + internship_score * W.internship) / 100
    );

    const level = overall >= 80 ? 'ready' : overall >= 60 ? 'good' : overall >= 40 ? 'needs_work' : 'critical';

    return { cgpa_score, attendance_score, mock_score, skills_score, achievement_score, internship_score, overall_score: overall, overall_pct: overall, level };
  } catch {
    return { cgpa_score: 0, attendance_score: 0, mock_score: 0, skills_score: 0, achievement_score: 0, internship_score: 0, overall_score: 0, overall_pct: 0, level: 'critical' };
  }
}

router.get('/my', authenticate, (req, res) => {
  try {
    const scores = computeScore(req.user.id);
    // Upsert
    db.prepare("INSERT OR REPLACE INTO placement_readiness (student_id,cgpa_score,attendance_score,mock_score,skills_score,achievement_score,internship_score,overall_score,overall_pct,level,computed_at) VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))")
      .run(req.user.id, scores.cgpa_score, scores.attendance_score, scores.mock_score, scores.skills_score, scores.achievement_score, scores.internship_score, scores.overall_score, scores.overall_pct, scores.level);
    res.json({ student_id: req.user.id, ...scores, weights: W });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/batch', authenticate, authorize('admin','registrar','hod','placement','faculty'), (req, res) => {
  try {
    const { department, recompute } = req.query;

    let studentsSql = "SELECT u.id, u.name, u.email, u.department FROM users u WHERE u.role='student' AND u.is_active=1";
    const p = [];
    if (department) { studentsSql += ' AND u.department=?'; p.push(department); }
    studentsSql += ' ORDER BY u.name';
    const students = db.prepare(studentsSql).all(...p);

    const result = students.map((s, idx) => {
      const scores = computeScore(s.id);
      if (recompute === '1') {
        try {
          db.prepare("INSERT OR REPLACE INTO placement_readiness (student_id,cgpa_score,attendance_score,mock_score,skills_score,achievement_score,internship_score,overall_score,overall_pct,level,computed_at) VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))")
            .run(s.id, scores.cgpa_score, scores.attendance_score, scores.mock_score, scores.skills_score, scores.achievement_score, scores.internship_score, scores.overall_score, scores.overall_pct, scores.level);
        } catch { /* silent */ }
      }
      return { ...s, ...scores };
    });

    // Rank by overall score
    result.sort((a, b) => b.overall_score - a.overall_score);
    result.forEach((r, i) => r.rank = i + 1);

    res.json(result);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/student/:id', authenticate, authorize('admin','registrar','hod','placement','faculty'), (req, res) => {
  try {
    const student = db.prepare("SELECT id, name, email, department FROM users WHERE id=? AND role='student'").get(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found.' });
    const scores = computeScore(parseInt(req.params.id));
    res.json({ student, ...scores, weights: W });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/overview', authenticate, authorize('admin','registrar','hod','placement'), (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='student' AND is_active=1").get().c;
    const byLevel = db.prepare("SELECT level, COUNT(*) as cnt FROM placement_readiness GROUP BY level").all();
    const avg = db.prepare("SELECT AVG(overall_score) as avg FROM placement_readiness").get();
    const topStudents = db.prepare(`
      SELECT pr.*, u.name, u.department FROM placement_readiness pr
      JOIN users u ON pr.student_id=u.id ORDER BY pr.overall_score DESC LIMIT 10
    `).all();
    res.json({ total, byLevel, avgScore: Math.round(avg?.avg || 0), topStudents });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
