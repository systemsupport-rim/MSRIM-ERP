const express = require('express');
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

function genGatewayRef() {
  return `MSRIM-GW-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
}

// GET /stats — admins see all, students see own
router.get('/stats', (req, res) => {
  try {
    const isAdmin = ['admin', 'accounts', 'registrar'].includes(req.user.role);
    const uid = req.user.id;
    const total   = isAdmin
      ? db.prepare("SELECT COUNT(*) as c FROM payment_transactions").get()
      : db.prepare("SELECT COUNT(*) as c FROM payment_transactions WHERE student_id=?").get(uid);
    const success = isAdmin
      ? db.prepare("SELECT COUNT(*) as c FROM payment_transactions WHERE status='success'").get()
      : db.prepare("SELECT COUNT(*) as c FROM payment_transactions WHERE student_id=? AND status='success'").get(uid);
    const amount  = isAdmin
      ? db.prepare("SELECT COALESCE(SUM(amount),0) as v FROM payment_transactions WHERE status='success'").get()
      : db.prepare("SELECT COALESCE(SUM(amount),0) as v FROM payment_transactions WHERE student_id=? AND status='success'").get(uid);
    const pending = isAdmin
      ? db.prepare("SELECT COUNT(*) as c FROM payment_transactions WHERE status='pending'").get()
      : db.prepare("SELECT COUNT(*) as c FROM payment_transactions WHERE student_id=? AND status='pending'").get(uid);
    res.json({ total: total.c, successful: success.c, totalAmount: amount.v, pending: pending.c });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /receipt/:receipt_no
router.get('/receipt/:receipt_no', (req, res) => {
  const row = db.prepare('SELECT * FROM payment_transactions WHERE receipt_no = ?').get(req.params.receipt_no);
  if (!row) return res.status(404).json({ error: 'Receipt not found.' });
  if (req.user.role === 'student' && row.student_id !== req.user.id) return res.status(403).json({ error: 'Access denied.' });
  res.json(row);
});

// GET /
router.get('/', (req, res) => {
  const isAdmin = ['admin', 'accounts', 'registrar'].includes(req.user.role);
  let q = 'SELECT * FROM payment_transactions';
  const params = [];
  if (!isAdmin) { q += ' WHERE student_id = ?'; params.push(req.user.id); }
  q += ' ORDER BY created_at DESC LIMIT 500';
  res.json(db.prepare(q).all(...params));
});

// POST /initiate
router.post('/initiate', (req, res) => {
  const isAdmin = ['admin', 'accounts', 'registrar'].includes(req.user.role);
  const student_id = isAdmin ? (req.body.student_id || req.user.id) : req.user.id;
  const { amount, purpose, payment_method } = req.body;
  if (!amount || !purpose) return res.status(400).json({ error: 'amount and purpose required.' });

  const student = db.prepare('SELECT name FROM users WHERE id = ?').get(student_id);
  const student_name = student ? student.name : 'Unknown';

  const gateway_ref = genGatewayRef();
  // Temporary receipt_no using timestamp; will be updated with real id after insert
  const tempReceipt = `RCPT-${new Date().getFullYear()}-TEMP-${Date.now()}`;

  const result = db.prepare(
    'INSERT INTO payment_transactions (student_id, student_name, amount, purpose, payment_method, gateway_ref, status, receipt_no) VALUES (?, ?, ?, ?, ?, ?, \'pending\', ?)'
  ).run(student_id, student_name, amount, purpose, payment_method || 'online', gateway_ref, tempReceipt);

  const id = result.lastInsertRowid;
  const receipt_no = `RCPT-${new Date().getFullYear()}-${String(id).padStart(6, '0')}`;
  db.prepare('UPDATE payment_transactions SET receipt_no = ? WHERE id = ?').run(receipt_no, id);

  res.status(201).json({ id, gateway_ref, receipt_no });
});

// POST /:id/confirm
router.post('/:id/confirm', (req, res) => {
  const row = db.prepare('SELECT * FROM payment_transactions WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Transaction not found.' });
  const isAdmin = ['admin', 'accounts', 'registrar'].includes(req.user.role);
  if (!isAdmin && row.student_id !== req.user.id) return res.status(403).json({ error: 'Access denied.' });
  db.prepare('UPDATE payment_transactions SET status = \'success\' WHERE id = ?').run(req.params.id);
  const updated = db.prepare('SELECT * FROM payment_transactions WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// POST /:id/fail
router.post('/:id/fail', (req, res) => {
  const row = db.prepare('SELECT * FROM payment_transactions WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Transaction not found.' });
  const isAdmin = ['admin', 'accounts', 'registrar'].includes(req.user.role);
  if (!isAdmin && row.student_id !== req.user.id) return res.status(403).json({ error: 'Access denied.' });
  db.prepare('UPDATE payment_transactions SET status = \'failed\' WHERE id = ?').run(req.params.id);
  res.json({ message: 'Payment marked as failed.' });
});

// POST /:id/refund
router.post('/:id/refund', authorize('admin', 'accounts'), (req, res) => {
  db.prepare('UPDATE payment_transactions SET status = \'refunded\' WHERE id = ?').run(req.params.id);
  res.json({ message: 'Refund processed.' });
});

module.exports = router;
