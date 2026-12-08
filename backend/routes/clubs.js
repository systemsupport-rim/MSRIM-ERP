const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// Returns club IDs the current user is a member of (efficient single query)
router.get('/my-memberships', authenticate, (req, res) => {
  try {
    const rows = db.prepare("SELECT club_id, role FROM club_members WHERE student_id=?").all(req.user.id);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM clubs").get().c;
    const active = db.prepare("SELECT COUNT(*) as c FROM clubs WHERE status = 'active'").get().c;
    const members = db.prepare("SELECT COUNT(*) as c FROM club_members").get().c;
    res.json({ total, active, members });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const clubs = db.prepare(`
      SELECT cl.*, u.name as faculty_advisor_name,
        (SELECT COUNT(*) FROM club_members WHERE club_id = cl.id) as member_count
      FROM clubs cl
      LEFT JOIN users u ON cl.faculty_advisor_id = u.id
      ORDER BY cl.name ASC
    `).all();
    res.json(clubs);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { name, type, description, faculty_advisor_id, established_year } = req.body;
    if (!name || !type) return res.status(400).json({ error: 'Name and type are required.' });
    const r = db.prepare(`
      INSERT INTO clubs (name, type, description, faculty_advisor_id, established_year, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `).run(name, type, description || null, faculty_advisor_id || null, established_year || null);
    res.json({ id: r.lastInsertRowid, message: 'Club created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { name, type, description, faculty_advisor_id, established_year, status } = req.body;
    db.prepare(`
      UPDATE clubs SET name=?, type=?, description=?, faculty_advisor_id=?,
        established_year=?, status=? WHERE id=?
    `).run(name, type, description, faculty_advisor_id || null, established_year, status, req.params.id);
    res.json({ message: 'Club updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM clubs WHERE id = ?").run(req.params.id);
    res.json({ message: 'Club deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id/members', authenticate, (req, res) => {
  try {
    const members = db.prepare(`
      SELECT cm.*, u.name, u.email, u.department
      FROM club_members cm
      LEFT JOIN users u ON cm.student_id = u.id
      WHERE cm.club_id = ?
      ORDER BY cm.role ASC, u.name ASC
    `).all(req.params.id);
    res.json(members);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/join', authenticate, (req, res) => {
  try {
    const existing = db.prepare("SELECT id FROM club_members WHERE club_id=? AND student_id=?").get(req.params.id, req.user.id);
    if (existing) return res.status(409).json({ error: 'Already a member.' });
    db.prepare("INSERT INTO club_members (club_id, student_id, role, joined_at) VALUES (?, ?, 'member', datetime('now'))").run(req.params.id, req.user.id);
    res.json({ message: 'Joined club successfully.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id/leave', authenticate, (req, res) => {
  try {
    db.prepare("DELETE FROM club_members WHERE club_id=? AND student_id=?").run(req.params.id, req.user.id);
    res.json({ message: 'Left club.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/members', authenticate, authorize('admin', 'hod', 'registrar'), (req, res) => {
  try {
    const { student_id, role } = req.body;
    if (!student_id) return res.status(400).json({ error: 'student_id is required.' });
    db.prepare(`
      INSERT OR REPLACE INTO club_members (club_id, student_id, role, joined_at)
      VALUES (?, ?, ?, datetime('now'))
    `).run(req.params.id, student_id, role || 'member');
    res.json({ message: 'Member added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
