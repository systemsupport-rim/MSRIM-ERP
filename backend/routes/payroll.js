const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// ── Salary Structures ────────────────────────────────────────────────────────
router.get('/structures', authenticate, (req, res) => {
  try {
    res.json(db.prepare("SELECT * FROM salary_structures ORDER BY basic DESC").all());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/structures', authenticate, authorize('admin', 'accounts'), (req, res) => {
  try {
    const { designation, basic, hra_pct, da, ta, medical_allowance, special_allowance, pf_applicable, esi_applicable } = req.body;
    if (!designation || basic == null) return res.status(400).json({ error: 'designation and basic required.' });
    const r = db.prepare("INSERT OR REPLACE INTO salary_structures (designation,basic,hra_pct,da,ta,medical_allowance,special_allowance,pf_applicable,esi_applicable) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(designation, basic, hra_pct ?? 40, da ?? 0, ta ?? 1600, medical_allowance ?? 1250, special_allowance ?? 0, pf_applicable ? 1 : 0, esi_applicable ? 1 : 0);
    res.json({ id: r.lastInsertRowid, message: 'Salary structure saved.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/structures/:id', authenticate, authorize('admin', 'accounts'), (req, res) => {
  try {
    const f = req.body;
    db.prepare("UPDATE salary_structures SET designation=COALESCE(?,designation),basic=COALESCE(?,basic),hra_pct=COALESCE(?,hra_pct),da=COALESCE(?,da),ta=COALESCE(?,ta),medical_allowance=COALESCE(?,medical_allowance),special_allowance=COALESCE(?,special_allowance),pf_applicable=COALESCE(?,pf_applicable),esi_applicable=COALESCE(?,esi_applicable) WHERE id=?")
      .run(f.designation ?? null, f.basic ?? null, f.hra_pct ?? null, f.da ?? null, f.ta ?? null, f.medical_allowance ?? null, f.special_allowance ?? null, f.pf_applicable ?? null, f.esi_applicable ?? null, req.params.id);
    res.json({ message: 'Updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Payroll Runs ─────────────────────────────────────────────────────────────
router.get('/runs', authenticate, authorize('admin', 'accounts', 'registrar'), (req, res) => {
  try {
    const runs = db.prepare("SELECT pr.*, u.name as processed_by_name FROM payroll_runs pr LEFT JOIN users u ON pr.processed_by=u.id ORDER BY pr.run_year DESC, pr.run_month DESC").all();
    res.json(runs);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/runs/:id', authenticate, authorize('admin', 'accounts', 'registrar'), (req, res) => {
  try {
    const run = db.prepare("SELECT * FROM payroll_runs WHERE id=?").get(req.params.id);
    if (!run) return res.status(404).json({ error: 'Not found.' });
    const entries = db.prepare(`
      SELECT pe.*, u.name as employee_name, u.email, u.department
      FROM payroll_entries pe JOIN users u ON pe.employee_id=u.id
      WHERE pe.run_id=? ORDER BY u.name
    `).all(req.params.id);
    res.json({ run, entries });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Create a new payroll run and auto-compute entries from salary structures
router.post('/runs', authenticate, authorize('admin', 'accounts'), (req, res) => {
  try {
    const { run_month, run_year, notes } = req.body;
    if (!run_month || !run_year) return res.status(400).json({ error: 'run_month and run_year required.' });

    // Create run header
    const runRow = db.prepare("INSERT INTO payroll_runs (run_month,run_year,notes,processed_by,processed_at) VALUES (?,?,?,?,datetime('now'))")
      .run(run_month, run_year, notes || null, req.user.id);
    const runId = runRow.lastInsertRowid;

    // Get all active faculty + staff
    const employees = db.prepare("SELECT id, name, email, department FROM users WHERE is_active=1 AND role IN ('faculty','hod','registrar','librarian','accounts','placement','staff') ORDER BY name").all();

    let totalGross = 0, totalDed = 0, totalNet = 0;
    const daysInMonth = 26; // working days

    const ins = db.prepare("INSERT OR IGNORE INTO payroll_entries (run_id,employee_id,designation,days_in_month,days_worked,basic,hra,da,ta,medical_allowance,special_allowance,gross_salary,pf_employee,esi_employee,professional_tax,total_deductions,net_salary) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");

    for (const emp of employees) {
      // Try to match salary structure by designation (from users.designation extended column)
      const empDetail = db.prepare("SELECT designation FROM users WHERE id=?").get(emp.id);
      const desig = empDetail?.designation || null;
      let ss = desig ? db.prepare("SELECT * FROM salary_structures WHERE designation=? AND is_active=1").get(desig) : null;
      if (!ss) ss = db.prepare("SELECT * FROM salary_structures WHERE designation='Assistant Professor' AND is_active=1").get();
      if (!ss) continue;

      const basic = ss.basic;
      const hra = Math.round(basic * ss.hra_pct / 100);
      const da = ss.da || 0;
      const ta = ss.ta || 0;
      const med = ss.medical_allowance || 0;
      const spec = ss.special_allowance || 0;
      const gross = basic + hra + da + ta + med + spec;

      // PF: 12% of basic (capped at ₹1800 if basic > 15000)
      const pf = ss.pf_applicable ? Math.min(Math.round(basic * 0.12), basic > 15000 ? 1800 : basic * 0.12) : 0;
      // ESI: 0.75% of gross only if gross ≤ 21000
      const esi = (ss.esi_applicable && gross <= 21000) ? Math.round(gross * 0.0075) : 0;
      // Professional Tax (Karnataka slab)
      const pt = gross > 15000 ? 200 : gross > 10000 ? 150 : gross > 7500 ? 100 : 0;
      const totalDedEmp = pf + esi + pt;
      const net = gross - totalDedEmp;

      ins.run(runId, emp.id, desig, daysInMonth, daysInMonth, basic, hra, da, ta, med, spec, gross, pf, esi, pt, totalDedEmp, net);
      totalGross += gross; totalDed += totalDedEmp; totalNet += net;
    }

    db.prepare("UPDATE payroll_runs SET status='processed',total_gross=?,total_deductions=?,total_net=?,total_employees=? WHERE id=?")
      .run(Math.round(totalGross), Math.round(totalDed), Math.round(totalNet), employees.length, runId);

    res.json({ id: runId, employees: employees.length, totalGross: Math.round(totalGross), totalNet: Math.round(totalNet), message: 'Payroll run created and computed.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/runs/:id/status', authenticate, authorize('admin', 'accounts', 'registrar'), (req, res) => {
  try {
    const { status } = req.body;
    const updates = { status };
    if (status === 'approved') { updates.approved_by = req.user.id; updates.approved_at = "datetime('now')"; }
    if (status === 'paid') { updates.paid_at = "datetime('now')"; }
    db.prepare("UPDATE payroll_runs SET status=?, approved_by=CASE WHEN ?='approved' THEN ? ELSE approved_by END WHERE id=?")
      .run(status, status, req.user.id, req.params.id);
    res.json({ message: 'Status updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Update individual entry (manual overrides)
router.put('/entries/:id', authenticate, authorize('admin', 'accounts'), (req, res) => {
  try {
    const { days_worked, leave_days, other_earnings, tds, advance_deduction, other_deductions, bank_account, remarks } = req.body;
    const entry = db.prepare("SELECT * FROM payroll_entries WHERE id=?").get(req.params.id);
    if (!entry) return res.status(404).json({ error: 'Entry not found.' });

    const dw = days_worked ?? entry.days_worked;
    const ld = leave_days ?? entry.leave_days;
    const oe = other_earnings ?? entry.other_earnings;
    const tdsVal = tds ?? entry.tds;
    const adv = advance_deduction ?? entry.advance_deduction;
    const od = other_deductions ?? entry.other_deductions;

    // Recompute proportionally if days differ
    const factor = entry.days_in_month > 0 ? dw / entry.days_in_month : 1;
    const basic = Math.round(entry.basic * factor);
    const hra = Math.round(entry.hra * factor);
    const gross = basic + hra + Math.round(entry.da * factor) + entry.ta + entry.medical_allowance + entry.special_allowance + parseFloat(oe || 0);
    const pf = Math.min(Math.round(basic * 0.12), basic > 15000 ? 1800 : basic * 0.12);
    const esi = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
    const pt = gross > 15000 ? 200 : gross > 10000 ? 150 : 0;
    const totalDed = pf + esi + pt + parseFloat(tdsVal || 0) + parseFloat(adv || 0) + parseFloat(od || 0);
    const net = gross - totalDed;

    db.prepare("UPDATE payroll_entries SET days_worked=?,leave_days=?,other_earnings=?,gross_salary=?,pf_employee=?,esi_employee=?,tds=?,advance_deduction=?,other_deductions=?,total_deductions=?,net_salary=?,bank_account=COALESCE(?,bank_account),remarks=COALESCE(?,remarks) WHERE id=?")
      .run(dw, ld, oe, gross, pf, esi, tdsVal, adv, od, totalDed, net, bank_account ?? null, remarks ?? null, req.params.id);

    // Update run totals
    const run = db.prepare("SELECT id FROM payroll_runs WHERE id=(SELECT run_id FROM payroll_entries WHERE id=?)").get(req.params.id);
    if (run) {
      const tots = db.prepare("SELECT SUM(gross_salary) as g, SUM(total_deductions) as d, SUM(net_salary) as n FROM payroll_entries WHERE run_id=?").get(run.id);
      db.prepare("UPDATE payroll_runs SET total_gross=?,total_deductions=?,total_net=? WHERE id=?").run(Math.round(tots.g), Math.round(tots.d), Math.round(tots.n), run.id);
    }
    res.json({ message: 'Entry updated.', gross, net });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Pay slip for a specific employee in a run
router.get('/payslip/:run_id/:employee_id', authenticate, (req, res) => {
  try {
    const isOwn = req.user.id === parseInt(req.params.employee_id);
    const isAdmin = ['admin', 'accounts', 'registrar'].includes(req.user.role);
    if (!isOwn && !isAdmin) return res.status(403).json({ error: 'Forbidden.' });
    const entry = db.prepare(`
      SELECT pe.*, u.name, u.email, u.department, pr.run_month, pr.run_year, pr.status as run_status
      FROM payroll_entries pe
      JOIN users u ON pe.employee_id=u.id
      JOIN payroll_runs pr ON pe.run_id=pr.id
      WHERE pe.run_id=? AND pe.employee_id=?
    `).get(req.params.run_id, req.params.employee_id);
    if (!entry) return res.status(404).json({ error: 'Pay slip not found.' });
    res.json(entry);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// My pay slips
router.get('/my-payslips', authenticate, (req, res) => {
  try {
    const slips = db.prepare(`
      SELECT pe.id, pe.run_id, pe.gross_salary, pe.net_salary, pe.total_deductions,
             pr.run_month, pr.run_year, pr.status as run_status
      FROM payroll_entries pe JOIN payroll_runs pr ON pe.run_id=pr.id
      WHERE pe.employee_id=? ORDER BY pr.run_year DESC, pr.run_month DESC
    `).all(req.user.id);
    res.json(slips);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', authenticate, authorize('admin', 'accounts', 'registrar'), (req, res) => {
  try {
    const latestRun = db.prepare("SELECT * FROM payroll_runs ORDER BY run_year DESC, run_month DESC LIMIT 1").get();
    const totalEmployees = db.prepare("SELECT COUNT(*) as c FROM users WHERE is_active=1 AND role IN ('faculty','hod','registrar','librarian','accounts','placement','staff')").get().c;
    const totalRuns = db.prepare("SELECT COUNT(*) as c FROM payroll_runs").get().c;
    const structures = db.prepare("SELECT COUNT(*) as c FROM salary_structures WHERE is_active=1").get().c;
    res.json({ latestRun, totalEmployees, totalRuns, structures });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
