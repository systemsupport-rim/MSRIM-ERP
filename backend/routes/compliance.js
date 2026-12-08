const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

const REPORT_DESCRIPTIONS = {
  aishe:    'All India Survey on Higher Education (MHRD)',
  aicte:    'AICTE Annual Report & Compliance',
  ugc:      'UGC Data Returns',
  naac_ssr: 'NAAC Self-Study Report Data',
  nirf:     'National Institutional Ranking Framework',
  nba:      'National Board of Accreditation',
  custom:   'Custom Report',
};

function generateReportData(report_type) {
  const students   = db.prepare("SELECT COUNT(*) as total FROM users WHERE role='student' AND is_active=1").get();
  const faculty    = db.prepare("SELECT COUNT(*) as total FROM users WHERE role IN ('faculty','hod') AND is_active=1").get();
  const programs   = db.prepare("SELECT COUNT(DISTINCT program_id) as total FROM students").get();
  const courses    = db.prepare("SELECT COUNT(*) as total FROM courses").get();

  const base = {
    students: students.total,
    faculty:  faculty.total,
    programs: programs.total,
    courses:  courses.total,
    generated_at: new Date().toISOString(),
    description: REPORT_DESCRIPTIONS[report_type] || 'Custom Report',
  };

  if (report_type === 'aishe') {
    const genderBreakdown = db.prepare(`
      SELECT gender, COUNT(*) as count FROM users WHERE role='student' AND is_active=1 GROUP BY gender
    `).all();
    const deptBreakdown = db.prepare(`
      SELECT department, COUNT(*) as count FROM users WHERE role='student' AND is_active=1 AND department IS NOT NULL GROUP BY department ORDER BY count DESC LIMIT 10
    `).all();
    const facultyDesig = db.prepare(`
      SELECT designation, COUNT(*) as count FROM users WHERE role IN ('faculty','hod') AND is_active=1 GROUP BY designation
    `).all();
    return { ...base, gender_breakdown: genderBreakdown, dept_breakdown: deptBreakdown, faculty_by_designation: facultyDesig };
  }

  if (report_type === 'aicte') {
    const progList = db.prepare("SELECT DISTINCT program_id FROM students").all();
    const facultyStudentRatio = faculty.total > 0 ? (students.total / faculty.total).toFixed(2) : 'N/A';
    return { ...base, program_count: progList.length, faculty_student_ratio: facultyStudentRatio };
  }

  if (report_type === 'ugc') {
    const courseList = db.prepare("SELECT code, name, credits, semester FROM courses LIMIT 50").all();
    let researchTotal = 0;
    try { researchTotal = db.prepare("SELECT COUNT(*) as total FROM research_publications").get().total; } catch(_) {}
    return { ...base, courses_list: courseList, research_publications: researchTotal };
  }

  if (report_type === 'nirf') {
    let placementsTotal = 0;
    try { placementsTotal = db.prepare("SELECT COUNT(*) as total FROM placements WHERE status='placed'").get().total; } catch(_) {}
    return { ...base, placements: placementsTotal };
  }

  return base;
}

// GET /stats
router.get('/stats', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const counts = db.prepare(`
      SELECT report_type, COUNT(*) as count FROM compliance_reports GROUP BY report_type
    `).all();
    const latest = db.prepare(`
      SELECT * FROM compliance_reports ORDER BY created_at DESC LIMIT 5
    `).all();
    res.json({ by_type: counts, latest });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET / — list all reports
router.get('/', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT cr.id, cr.report_type, cr.academic_year, cr.status, cr.created_at,
             u.name as generated_by_name
      FROM compliance_reports cr
      LEFT JOIN users u ON cr.generated_by = u.id
      ORDER BY cr.created_at DESC
    `).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /generate — generate a new report
router.post('/generate', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const { report_type, academic_year } = req.body;
    if (!report_type || !academic_year) return res.status(400).json({ error: 'report_type and academic_year are required.' });
    const validTypes = ['aishe', 'aicte', 'ugc', 'naac_ssr', 'nirf', 'nba', 'custom'];
    if (!validTypes.includes(report_type)) return res.status(400).json({ error: 'Invalid report_type.' });

    const data = generateReportData(report_type);
    const json = JSON.stringify(data);

    const r = db.prepare(`
      INSERT INTO compliance_reports (report_type, academic_year, status, generated_data, generated_by)
      VALUES (?, ?, 'generated', ?, ?)
    `).run(report_type, academic_year, json, req.user.id);

    res.status(201).json({ id: r.lastInsertRowid, report_type, academic_year, data, message: 'Report generated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /:id/submit — mark as submitted
router.put('/:id/submit', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const rpt = db.prepare("SELECT id FROM compliance_reports WHERE id=?").get(req.params.id);
    if (!rpt) return res.status(404).json({ error: 'Report not found.' });
    db.prepare("UPDATE compliance_reports SET status='submitted' WHERE id=?").run(req.params.id);
    res.json({ message: 'Report marked as submitted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /:id — delete report
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    const rpt = db.prepare("SELECT id FROM compliance_reports WHERE id=?").get(req.params.id);
    if (!rpt) return res.status(404).json({ error: 'Report not found.' });
    db.prepare("DELETE FROM compliance_reports WHERE id=?").run(req.params.id);
    res.json({ message: 'Report deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /:id/data — get generated_data for a report
router.get('/:id/data', authenticate, authorize('admin', 'registrar', 'hod'), (req, res) => {
  try {
    const rpt = db.prepare("SELECT * FROM compliance_reports WHERE id=?").get(req.params.id);
    if (!rpt) return res.status(404).json({ error: 'Report not found.' });
    const data = rpt.generated_data ? JSON.parse(rpt.generated_data) : null;
    res.json({ ...rpt, generated_data: data });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
