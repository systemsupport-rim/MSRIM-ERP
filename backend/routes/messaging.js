const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.get('/inbox', authenticate, (req, res) => {
  try {
    const msgs = db.prepare(`
      SELECT m.*, u.name as sender_name, u.role as sender_role
      FROM messages m JOIN users u ON m.sender_id=u.id
      WHERE m.recipient_id=? AND m.is_deleted_recipient=0
      ORDER BY m.created_at DESC LIMIT 100
    `).all(req.user.id);
    res.json(msgs);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/sent', authenticate, (req, res) => {
  try {
    const msgs = db.prepare(`
      SELECT m.*, u.name as recipient_name, u.role as recipient_role
      FROM messages m JOIN users u ON m.recipient_id=u.id
      WHERE m.sender_id=? AND m.is_deleted_sender=0
      ORDER BY m.created_at DESC LIMIT 100
    `).all(req.user.id);
    res.json(msgs);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/unread-count', authenticate, (req, res) => {
  try {
    const count = db.prepare("SELECT COUNT(*) as c FROM messages WHERE recipient_id=? AND is_read=0 AND is_deleted_recipient=0").get(req.user.id).c;
    res.json({ count });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/thread/:id', authenticate, (req, res) => {
  try {
    const root = db.prepare(`
      SELECT m.*, us.name as sender_name, ur.name as recipient_name
      FROM messages m
      JOIN users us ON m.sender_id=us.id
      JOIN users ur ON m.recipient_id=ur.id
      WHERE m.id=? AND (m.sender_id=? OR m.recipient_id=?)
    `).get(req.params.id, req.user.id, req.user.id);
    if (!root) return res.status(404).json({ error: 'Not found.' });
    const replies = db.prepare(`
      SELECT m.*, us.name as sender_name, ur.name as recipient_name
      FROM messages m
      JOIN users us ON m.sender_id=us.id
      JOIN users ur ON m.recipient_id=ur.id
      WHERE m.parent_id=? ORDER BY m.created_at ASC
    `).all(req.params.id);
    if (root.recipient_id === req.user.id && !root.is_read) {
      db.prepare("UPDATE messages SET is_read=1 WHERE id=?").run(req.params.id);
    }
    res.json({ root, replies });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/send', authenticate, (req, res) => {
  try {
    const { recipient_id, subject, body, parent_id } = req.body;
    if (!recipient_id || !body) return res.status(400).json({ error: 'recipient_id and body required.' });
    const recipient = db.prepare("SELECT id FROM users WHERE id=?").get(recipient_id);
    if (!recipient) return res.status(404).json({ error: 'Recipient not found.' });
    const r = db.prepare("INSERT INTO messages (sender_id,recipient_id,subject,body,parent_id) VALUES (?,?,?,?,?)")
      .run(req.user.id, recipient_id, subject || null, body, parent_id || null);
    res.json({ id: r.lastInsertRowid, message: 'Message sent.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/read', authenticate, (req, res) => {
  try {
    db.prepare("UPDATE messages SET is_read=1 WHERE id=? AND recipient_id=?").run(req.params.id, req.user.id);
    res.json({ message: 'Marked as read.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, (req, res) => {
  try {
    const msg = db.prepare("SELECT * FROM messages WHERE id=?").get(req.params.id);
    if (!msg) return res.status(404).json({ error: 'Not found.' });
    if (msg.sender_id === req.user.id) {
      db.prepare("UPDATE messages SET is_deleted_sender=1 WHERE id=?").run(req.params.id);
    } else if (msg.recipient_id === req.user.id) {
      db.prepare("UPDATE messages SET is_deleted_recipient=1 WHERE id=?").run(req.params.id);
    } else {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    res.json({ message: 'Deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/users', authenticate, (req, res) => {
  try {
    const { q } = req.query;
    let sql = "SELECT id, name, role, email FROM users WHERE id != ? AND is_active=1";
    const p = [req.user.id];
    if (q) { sql += " AND (name LIKE ? OR email LIKE ?)"; p.push(`%${q}%`, `%${q}%`); }
    sql += " ORDER BY name LIMIT 50";
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
