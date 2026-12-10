const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Question bank
router.get('/questions', authenticate, (req, res) => {
  try {
    const { subject, difficulty } = req.query;
    let sql = "SELECT qb.*, u.name as created_by_name FROM question_bank qb LEFT JOIN users u ON qb.created_by=u.id WHERE 1=1";
    const p = [];
    if (subject) { sql += ' AND qb.subject=?'; p.push(subject); }
    if (difficulty) { sql += ' AND qb.difficulty=?'; p.push(difficulty); }
    sql += ' ORDER BY qb.subject, qb.topic, qb.id DESC LIMIT 500';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/questions', authenticate, authorize('admin', 'faculty', 'hod'), (req, res) => {
  try {
    const { subject, topic, question, option_a, option_b, option_c, option_d, correct_option, difficulty, marks } = req.body;
    if (!subject || !question || !option_a || !option_b || !option_c || !option_d || !correct_option)
      return res.status(400).json({ error: 'subject, question, all options and correct_option required.' });
    const r = db.prepare("INSERT INTO question_bank (subject,topic,question,option_a,option_b,option_c,option_d,correct_option,difficulty,marks,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run(subject, topic || null, question, option_a, option_b, option_c, option_d, correct_option, difficulty || 'medium', marks || 1, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Question added to bank.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/questions/:id', authenticate, authorize('admin', 'faculty', 'hod'), (req, res) => {
  try {
    const { subject, topic, question, option_a, option_b, option_c, option_d, correct_option, difficulty, marks } = req.body;
    db.prepare("UPDATE question_bank SET subject=COALESCE(?,subject), topic=COALESCE(?,topic), question=COALESCE(?,question), option_a=COALESCE(?,option_a), option_b=COALESCE(?,option_b), option_c=COALESCE(?,option_c), option_d=COALESCE(?,option_d), correct_option=COALESCE(?,correct_option), difficulty=COALESCE(?,difficulty), marks=COALESCE(?,marks) WHERE id=?")
      .run(subject ?? null, topic ?? null, question ?? null, option_a ?? null, option_b ?? null, option_c ?? null, option_d ?? null, correct_option ?? null, difficulty ?? null, marks ?? null, req.params.id);
    res.json({ message: 'Question updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/questions/:id', authenticate, authorize('admin', 'faculty', 'hod'), (req, res) => {
  try {
    db.prepare("DELETE FROM question_bank WHERE id=?").run(req.params.id);
    res.json({ message: 'Deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Exams
router.get('/exams', authenticate, (req, res) => {
  try {
    const { status } = req.query;
    let sql = `SELECT oe.*, u.name as created_by_name,
      (SELECT COUNT(*) FROM online_exam_questions oeq WHERE oeq.exam_id=oe.id) as question_count,
      (SELECT COUNT(*) FROM online_exam_attempts oea WHERE oea.exam_id=oe.id) as attempt_count
      FROM online_exams oe LEFT JOIN users u ON oe.created_by=u.id WHERE 1=1`;
    const p = [];
    if (status) { sql += ' AND oe.status=?'; p.push(status); }
    sql += ' ORDER BY oe.created_at DESC';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/exams/:id', authenticate, (req, res) => {
  try {
    const exam = db.prepare(`SELECT oe.*, u.name as created_by_name FROM online_exams oe LEFT JOIN users u ON oe.created_by=u.id WHERE oe.id=?`).get(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Not found.' });
    const questions = db.prepare(`
      SELECT oeq.id, oeq.display_order, qb.*
      FROM online_exam_questions oeq
      JOIN question_bank qb ON oeq.question_id=qb.id
      WHERE oeq.exam_id=? ORDER BY oeq.display_order
    `).all(req.params.id);
    // Hide correct answers if student
    if (req.user.role === 'student') {
      questions.forEach(q => { delete q.correct_option; });
    }
    res.json({ exam, questions });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/exams', authenticate, authorize('admin', 'faculty', 'hod'), (req, res) => {
  try {
    const { title, subject, exam_type, duration_minutes, total_marks, pass_marks, instructions, scheduled_start, scheduled_end, question_ids } = req.body;
    if (!title) return res.status(400).json({ error: 'title required.' });
    const r = db.prepare("INSERT INTO online_exams (title,subject,exam_type,duration_minutes,total_marks,pass_marks,instructions,scheduled_start,scheduled_end,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(title, subject || null, exam_type || 'quiz', duration_minutes || 60, total_marks || 0, pass_marks || 0, instructions || null, scheduled_start || null, scheduled_end || null, req.user.id);
    const examId = r.lastInsertRowid;
    if (Array.isArray(question_ids) && question_ids.length > 0) {
      const stmt = db.prepare("INSERT INTO online_exam_questions (exam_id,question_id,display_order) VALUES (?,?,?)");
      question_ids.forEach((qid, idx) => stmt.run(examId, qid, idx + 1));
      const totalMarks = db.prepare("SELECT COALESCE(SUM(marks),0) as t FROM question_bank WHERE id IN (" + question_ids.map(() => '?').join(',') + ")").get(...question_ids).t;
      db.prepare("UPDATE online_exams SET total_marks=? WHERE id=?").run(totalMarks, examId);
    }
    res.json({ id: examId, message: 'Exam created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/exams/:id', authenticate, authorize('admin', 'faculty', 'hod'), (req, res) => {
  try {
    const { title, subject, exam_type, duration_minutes, total_marks, pass_marks, instructions, scheduled_start, scheduled_end, status } = req.body;
    db.prepare("UPDATE online_exams SET title=COALESCE(?,title), subject=COALESCE(?,subject), exam_type=COALESCE(?,exam_type), duration_minutes=COALESCE(?,duration_minutes), total_marks=COALESCE(?,total_marks), pass_marks=COALESCE(?,pass_marks), instructions=COALESCE(?,instructions), scheduled_start=COALESCE(?,scheduled_start), scheduled_end=COALESCE(?,scheduled_end), status=COALESCE(?,status) WHERE id=?")
      .run(title ?? null, subject ?? null, exam_type ?? null, duration_minutes ?? null, total_marks ?? null, pass_marks ?? null, instructions ?? null, scheduled_start ?? null, scheduled_end ?? null, status ?? null, req.params.id);
    res.json({ message: 'Exam updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Student attempt
router.post('/exams/:id/start', authenticate, authorize('student'), (req, res) => {
  try {
    const exam = db.prepare("SELECT * FROM online_exams WHERE id=? AND status='published'").get(req.params.id);
    if (!exam) return res.status(400).json({ error: 'Exam not available.' });
    const existing = db.prepare("SELECT * FROM online_exam_attempts WHERE exam_id=? AND student_id=?").get(req.params.id, req.user.id);
    if (existing && existing.status !== 'in_progress') return res.status(400).json({ error: 'Already submitted.' });
    if (existing) return res.json({ attempt_id: existing.id, message: 'Resume attempt.' });
    const r = db.prepare("INSERT INTO online_exam_attempts (exam_id,student_id) VALUES (?,?)").run(req.params.id, req.user.id);
    res.json({ attempt_id: r.lastInsertRowid, message: 'Exam started.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/attempts/:aid/answer', authenticate, (req, res) => {
  try {
    const { question_id, selected_option } = req.body;
    const attempt = db.prepare("SELECT * FROM online_exam_attempts WHERE id=? AND student_id=? AND status='in_progress'").get(req.params.aid, req.user.id);
    if (!attempt) return res.status(400).json({ error: 'Invalid or already submitted attempt.' });
    const question = db.prepare("SELECT correct_option FROM question_bank WHERE id=?").get(question_id);
    const isCorrect = question && question.correct_option === selected_option ? 1 : 0;
    db.prepare("INSERT OR REPLACE INTO online_exam_responses (attempt_id,question_id,selected_option,is_correct) VALUES (?,?,?,?)")
      .run(req.params.aid, question_id, selected_option, isCorrect);
    res.json({ message: 'Answer saved.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/attempts/:aid/submit', authenticate, (req, res) => {
  try {
    const attempt = db.prepare("SELECT * FROM online_exam_attempts WHERE id=? AND student_id=? AND status='in_progress'").get(req.params.aid, req.user.id);
    if (!attempt) return res.status(400).json({ error: 'Invalid attempt.' });
    const score = db.prepare(`
      SELECT COALESCE(SUM(qb.marks),0) as total
      FROM online_exam_responses oer
      JOIN question_bank qb ON oer.question_id=qb.id
      WHERE oer.attempt_id=? AND oer.is_correct=1
    `).get(req.params.aid).total;
    db.prepare("UPDATE online_exam_attempts SET status='submitted', submitted_at=datetime('now'), score=? WHERE id=?").run(score, req.params.aid);
    const exam = db.prepare("SELECT total_marks, pass_marks FROM online_exams WHERE id=?").get(attempt.exam_id);
    const passed = exam && score >= (exam.pass_marks || 0);
    res.json({ score, totalMarks: exam?.total_marks, passed, message: 'Exam submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/exams/:id/results', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'faculty', 'hod'].includes(req.user.role);
    let sql = `SELECT oea.*, u.name as student_name FROM online_exam_attempts oea JOIN users u ON oea.student_id=u.id WHERE oea.exam_id=?`;
    const p = [req.params.id];
    if (!isAdmin) { sql += ' AND oea.student_id=?'; p.push(req.user.id); }
    sql += ' ORDER BY oea.score DESC';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
