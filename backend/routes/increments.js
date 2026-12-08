const express = require('express');
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

// GET /stats
router.get('/stats', authorize('admin', 'registrar', 'hod'), (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as c FROM employee_increments').get();
  const pending = db.prepare('SELECT COUNT(*) as c FROM employee_increments WHERE status = \'pending\'').get();
  const approved = db.prepare('SELECT COUNT(*) as c FROM employee_increments WHERE status = \'approved\'').get();
  const amount = db.prepare('SELECT COALESCE(SUM(new_salary - old_salary), 0) as v FROM employee_increments WHERE status = \'approved\'').get();
  res.json({ total: total.c, pending: pending.c, approved: approved.c, totalIncrementAmount: amount.v });
});

// GET /
router.get('/', authorize('admin', 'registrar', 'hod'), (req, res) => {
  const { status } = req.query;
  let q = `
    SELECT ei.*, e.name as employee_name, e.role as employee_role,
           a.name as approver_name, c.name as created_by_name
    FROM employee_increments ei
    JOIN users e ON ei.employee_id = e.id
    LEFT JOIN users a ON ei.approved_by = a.id
    LEFT JOIN users c ON ei.created_by = c.id
    WHERE 1=1
  `;
  const params = [];
  if (status) { q += ' AND ei.status = ?'; params.push(status); }
  q += ' ORDER BY ei.created_at DESC';
  res.json(db.prepare(q).all(...params));
});

// POST /
router.post('/', authorize('admin', 'registrar', 'hod'), (req, res) => {
  const { employee_id, type, old_designation, new_designation, old_salary, new_salary, effective_date, reason } = req.body;
  if (!employee_id || !type || !old_salary || !new_salary || !effective_date) {
    return res.status(400).json({ error: 'employee_id, type, old_salary, new_salary, effective_date required.' });
  }
  const incrementPercent = old_salary > 0 ? ((new_salary - old_salary) / old_salary * 100).toFixed(2) : 0;
  const result = db.prepare(
    'INSERT INTO employee_increments (employee_id, type, old_designation, new_designation, old_salary, new_salary, increment_percent, effective_date, reason, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(employee_id, type, old_designation || '', new_designation || '', old_salary, new_salary, incrementPercent, effective_date, reason || '', req.user.id);
  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /:id/approve
router.put('/:id/approve', authorize('admin', 'registrar'), (req, res) => {
  db.prepare('UPDATE employee_increments SET status = \'approved\', approved_by = ? WHERE id = ?').run(req.user.id, req.params.id);
  res.json({ message: 'Increment approved.' });
});

// PUT /:id/reject
router.put('/:id/reject', authorize('admin', 'registrar'), (req, res) => {
  db.prepare('UPDATE employee_increments SET status = \'rejected\', approved_by = ? WHERE id = ?').run(req.user.id, req.params.id);
  res.json({ message: 'Increment rejected.' });
});

// DELETE /:id
router.delete('/:id', authorize('admin'), (req, res) => {
  db.prepare('DELETE FROM employee_increments WHERE id = ?').run(req.params.id);
  res.json({ message: 'Record deleted.' });
});

module.exports = router;
