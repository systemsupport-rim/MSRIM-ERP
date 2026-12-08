const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const threads = db.prepare("SELECT COUNT(*) as c FROM forum_threads").get().c;
    const replies = db.prepare("SELECT COUNT(*) as c FROM forum_replies").get().c;
    const today = new Date().toISOString().slice(0, 10);
    const activeToday = db.prepare(`
      SELECT COUNT(DISTINCT author_id) as c FROM (
        SELECT author_id FROM forum_threads WHERE created_at >= ?
        UNION ALL
        SELECT author_id FROM forum_replies WHERE created_at >= ?
      )
    `).get(today, today).c;
    res.json({ threads, replies, activeToday });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const { course_id } = req.query;
    let sql = `
      SELECT t.*, u.name as author_name,
        c.name as course_name
      FROM forum_threads t
      LEFT JOIN users u ON t.author_id = u.id
      LEFT JOIN courses c ON t.course_id = c.id
    `;
    const params = [];
    if (course_id) { sql += ' WHERE t.course_id = ?'; params.push(course_id); }
    sql += ' ORDER BY t.pinned DESC, t.created_at DESC';
    res.json(db.prepare(sql).all(...params));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, (req, res) => {
  try {
    const { title, body, course_id } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'Title and body are required.' });
    const r = db.prepare(`
      INSERT INTO forum_threads (title, body, course_id, author_id, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).run(title, body, course_id || null, req.user.id);
    res.json({ id: r.lastInsertRowid, message: 'Thread created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const thread = db.prepare(`
      SELECT t.*, u.name as author_name, c.name as course_name
      FROM forum_threads t
      LEFT JOIN users u ON t.author_id = u.id
      LEFT JOIN courses c ON t.course_id = c.id
      WHERE t.id = ?
    `).get(req.params.id);
    if (!thread) return res.status(404).json({ error: 'Thread not found.' });
    const replies = db.prepare(`
      SELECT r.*, u.name as author_name
      FROM forum_replies r
      LEFT JOIN users u ON r.author_id = u.id
      WHERE r.thread_id = ?
      ORDER BY r.created_at ASC
    `).all(req.params.id);
    res.json({ ...thread, replies });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/reply', authenticate, (req, res) => {
  try {
    const { body } = req.body;
    if (!body) return res.status(400).json({ error: 'Reply body is required.' });
    const r = db.prepare(`
      INSERT INTO forum_replies (thread_id, body, author_id, created_at)
      VALUES (?, ?, ?, datetime('now'))
    `).run(req.params.id, body, req.user.id);
    db.prepare("UPDATE forum_threads SET reply_count = reply_count + 1 WHERE id = ?").run(req.params.id);
    res.json({ id: r.lastInsertRowid, message: 'Reply added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, (req, res) => {
  try {
    const thread = db.prepare("SELECT * FROM forum_threads WHERE id = ?").get(req.params.id);
    if (!thread) return res.status(404).json({ error: 'Thread not found.' });
    const canDelete = ['admin', 'hod', 'faculty'].includes(req.user.role) || thread.author_id === req.user.id;
    if (!canDelete) return res.status(403).json({ error: 'Not authorized.' });
    db.prepare("DELETE FROM forum_threads WHERE id = ?").run(req.params.id);
    res.json({ message: 'Thread deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id/pin', authenticate, authorize('admin', 'hod', 'faculty'), (req, res) => {
  try {
    const thread = db.prepare("SELECT pinned FROM forum_threads WHERE id = ?").get(req.params.id);
    if (!thread) return res.status(404).json({ error: 'Thread not found.' });
    const newPinned = thread.pinned ? 0 : 1;
    db.prepare("UPDATE forum_threads SET pinned = ? WHERE id = ?").run(newPinned, req.params.id);
    res.json({ pinned: newPinned, message: newPinned ? 'Thread pinned.' : 'Thread unpinned.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
