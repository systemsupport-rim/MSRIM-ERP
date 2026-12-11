const express = require('express');
const cors = require('cors');
const path = require('path');
const cookieParser = require('cookie-parser');
const { initializeDatabase } = require('./database/db');
const { extendDatabase } = require('./database/extend_db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000', 'http://localhost:5000'], credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

initializeDatabase();
extendDatabase();

// Core
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));

// Academic
app.use('/api/students', require('./routes/students'));
app.use('/api/faculty', require('./routes/faculty'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/examinations', require('./routes/examinations'));
app.use('/api/exams', require('./routes/exams_enhanced'));
app.use('/api/lms', require('./routes/lms'));
app.use('/api/obe', require('./routes/obe'));

// Finance
app.use('/api/fees', require('./routes/fees'));

// Library
app.use('/api/library', require('./routes/library'));

// Placements
app.use('/api/placements', require('./routes/placements'));

// Placement Management System v2
app.use('/api/companies', require('./routes/companies'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/assessments', require('./routes/assessments'));
app.use('/api/student-placement', require('./routes/student_placement'));

// Communication
app.use('/api/notices', require('./routes/notices'));
app.use('/api/feed', require('./routes/feed'));
app.use('/api/calendar', require('./routes/calendar'));

// Global Search
app.use('/api/search', require('./routes/search'));

// HR & Staff
app.use('/api/hr', require('./routes/hr'));
app.use('/api/leaves', require('./routes/leaves'));
app.use('/api/staff-attendance', require('./routes/staff_attendance'));

// Campus Services
app.use('/api/helpdesk', require('./routes/helpdesk'));
app.use('/api/infrastructure', require('./routes/infrastructure'));
app.use('/api/hostel', require('./routes/hostel'));

// Admissions
app.use('/api/admissions', require('./routes/admissions'));

// Drive
app.use('/api/drive', require('./routes/drive'));

// Mentor-Mentee
app.use('/api/mentor', require('./routes/mentor'));

// Feedback / IQAC
app.use('/api/feedback', require('./routes/feedback'));

// Parents
app.use('/api/parents', require('./routes/parents'));

// Structure / Core Data
app.use('/api/structure', require('./routes/structure'));

// Timetable
app.use('/api/timetable', require('./routes/timetable'));

// Classroom Schedule Management
app.use('/api/classroom-schedule', require('./routes/classroom_schedule'));

// Analytics
app.use('/api/analytics', require('./routes/analytics'));

// Reports
app.use('/api/reports', require('./routes/reports'));

// AI Intelligence Agents (continuous monitoring)
app.use('/api/agents', require('./routes/agents'));

// ── SAP-grade future-proof modules ──────────────────────────────────────────
// Workflow / Process Hub (Bright Process — SAP Workflow equivalent)
app.use('/api/workflow', require('./routes/workflow'));

// Finance Management (SAP FI equivalent)
app.use('/api/finance', require('./routes/finance'));

// Procurement / Materials Management (SAP MM equivalent)
app.use('/api/procurement', require('./routes/procurement'));

// Alumni Relations (SAP CRM equivalent)
app.use('/api/alumni', require('./routes/alumni'));

// Accreditation & Quality Management (NAAC / SAP QM equivalent)
app.use('/api/accreditation', require('./routes/accreditation'));

// ── Global B-School Grade Modules ────────────────────────────────────────────
// Research Management (publications, grants, patents, consultancy, PhD supervision)
app.use('/api/research', require('./routes/research'));

// Faculty Development Programs
app.use('/api/fdp', require('./routes/fdp'));

// Rankings & Accreditation Metrics (NIRF, QS, AACSB, EQUIS, FT)
app.use('/api/rankings', require('./routes/rankings'));

// Corporate Relations & Industry Connect (MOUs, guest lectures, advisory board)
app.use('/api/corporate-relations', require('./routes/corporate_relations'));

// Campus Life — Phase 8
app.use('/api/events', require('./routes/events'));
app.use('/api/transport', require('./routes/transport'));
app.use('/api/sports', require('./routes/sports'));

// Phase 10 — Policy & Rules modules
app.use('/api/certificates', require('./routes/certificates'));
app.use('/api/gate-pass', require('./routes/gate_pass'));
app.use('/api/no-dues', require('./routes/no_dues'));
app.use('/api/discipline', require('./routes/discipline'));
app.use('/api/anti-ragging', require('./routes/anti_ragging'));
app.use('/api/icc', require('./routes/icc'));
app.use('/api/attendance-policy', require('./routes/attendance_policy'));
app.use('/api/exam-eligibility', require('./routes/exam_eligibility'));
app.use('/api/fee-waivers', require('./routes/fee_waivers'));
app.use('/api/id-cards', require('./routes/id_cards'));
app.use('/api/compliance', require('./routes/compliance'));
app.use('/api/doc-requests', require('./routes/doc_requests'));

// Phase 9 — New modules
app.use('/api/canteen', require('./routes/canteen'));
app.use('/api/scholarships', require('./routes/scholarships'));
app.use('/api/grievances', require('./routes/grievances'));
app.use('/api/forums', require('./routes/forums'));
app.use('/api/clubs', require('./routes/clubs'));
app.use('/api/portfolio', require('./routes/portfolio'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/increments', require('./routes/increments'));
app.use('/api/payments', require('./routes/payments'));

// Phase 3-7 new modules
app.use('/api/curriculum', require('./routes/curriculum'));
app.use('/api/cms', require('./routes/cms'));
app.use('/api/notification-templates', require('./routes/notification_templates'));
app.use('/api/venues', require('./routes/venues'));
app.use('/api/audience', require('./routes/audience'));
app.use('/api/institution', require('./routes/institution'));

// Roles & Privileges management
app.use('/api/roles', require('./routes/roles'));

// Vision 2036 AI Brain — Intelligence Engine
app.use('/api/ai', require('./routes/ai_brain'));

// Phase 11: Communication & Smart Services
app.use('/api/health-center', require('./routes/health_center'));
app.use('/api/messaging', require('./routes/messaging'));
app.use('/api/faculty-workload', require('./routes/faculty_workload'));
app.use('/api/meetings', require('./routes/meetings'));
app.use('/api/comm-console', require('./routes/comm_console'));
app.use('/api/online-exams', require('./routes/online_exams'));
app.use('/api/report-cards', require('./routes/report_cards'));
app.use('/api/academic-planner', require('./routes/academic_planner'));

// Phase 12: HR & Payroll Suite
app.use('/api/payroll', require('./routes/payroll'));
app.use('/api/appraisal', require('./routes/appraisal'));
app.use('/api/assets', require('./routes/assets'));
app.use('/api/visitors', require('./routes/visitors'));

// Phase 13: Placement Intelligence Suite
app.use('/api/internships', require('./routes/internships'));
app.use('/api/mock-interviews', require('./routes/mock_interviews'));
app.use('/api/achievements', require('./routes/achievements'));
app.use('/api/placement-readiness', require('./routes/placement_readiness'));

app.get('/api/health', (req, res) => res.json({ status: 'OK', timestamp: new Date().toISOString(), name: 'MSRIM Digital Campus ERP', version: '3.6', modules: 118 }));

// Serve built React frontend (production mode — run BUILD-FRONTEND.bat first)
const frontendDist = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendDist));
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║       MSRIM Digital Campus ERP v3.6 - Running        ║
║       Backend: http://localhost:${PORT}                   ║
║       Modules: 118 | Roles: 9 | Features: 200+       ║
╚══════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
