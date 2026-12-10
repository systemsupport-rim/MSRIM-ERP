const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/logs', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar', 'hod'].includes(req.user.role);
    let sql = `SELECT cl.*, u.name as sent_by_name FROM comm_logs cl LEFT JOIN users u ON cl.sent_by=u.id WHERE 1=1`;
    const p = [];
    if (!isAdmin) { sql += ' AND cl.sent_by=?'; p.push(req.user.id); }
    sql += ' ORDER BY cl.created_at DESC LIMIT 200';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM comm_logs").get().c;
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = db.prepare("SELECT COUNT(*) as c FROM comm_logs WHERE DATE(created_at)=?").get(today).c;
    const totalReached = db.prepare("SELECT COALESCE(SUM(recipient_count),0) as s FROM comm_logs").get().s;
    const byChannel = db.prepare("SELECT channel, COUNT(*) as cnt FROM comm_logs GROUP BY channel").all();
    res.json({ total, todayCount, totalReached, byChannel });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/send', authenticate, authorize('admin', 'registrar', 'hod', 'faculty'), (req, res) => {
  try {
    const { channel, recipient_group, subject, message, scheduled_at } = req.body;
    if (!channel || !recipient_group || !message) return res.status(400).json({ error: 'channel, recipient_group and message required.' });

    // Calculate recipient count based on group
    let recipientCount = 0;
    try {
      if (recipient_group === 'all_students') {
        recipientCount = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='student' AND is_active=1").get().c;
      } else if (recipient_group === 'all_faculty') {
        recipientCount = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='faculty' AND is_active=1").get().c;
      } else if (recipient_group === 'all_staff') {
        recipientCount = db.prepare("SELECT COUNT(*) as c FROM users WHERE is_active=1").get().c;
      } else if (recipient_group === 'all_parents') {
        recipientCount = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='parent' AND is_active=1").get().c;
      } else {
        recipientCount = 1;
      }
    } catch { recipientCount = 0; }

    const status = scheduled_at ? 'sending' : 'sent';
    const r = db.prepare("INSERT INTO comm_logs (sent_by,channel,recipient_group,subject,message,recipient_count,status,scheduled_at) VALUES (?,?,?,?,?,?,?,?)")
      .run(req.user.id, channel, recipient_group, subject || null, message, recipientCount, status, scheduled_at || null);
    res.json({ id: r.lastInsertRowid, recipientCount, message: `Communication sent to ${recipientCount} recipients.` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/logs/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM comm_logs WHERE id=?").run(req.params.id);
    res.json({ message: 'Log deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
