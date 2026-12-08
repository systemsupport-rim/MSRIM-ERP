const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

function ensurePortfolio(userId) {
  let p = db.prepare("SELECT * FROM portfolios WHERE student_id = ?").get(userId);
  if (!p) {
    const r = db.prepare("INSERT INTO portfolios (student_id, updated_at) VALUES (?, datetime('now'))").run(userId);
    p = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(r.lastInsertRowid);
  }
  return p;
}

router.get('/my', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    res.json(portfolio);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/my', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const { bio, skills, linkedin_url, github_url, website_url } = req.body;
    db.prepare(`
      UPDATE portfolios SET bio=?, skills=?, linkedin_url=?, github_url=?, website_url=?, updated_at=datetime('now')
      WHERE id=?
    `).run(bio || null, skills || null, linkedin_url || null, github_url || null, website_url || null, portfolio.id);
    res.json({ message: 'Portfolio updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/my/projects', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const projects = db.prepare("SELECT * FROM portfolio_projects WHERE portfolio_id = ? ORDER BY created_at DESC").all(portfolio.id);
    res.json(projects);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/my/projects', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const { title, description, tech_stack, project_url, status } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required.' });
    const r = db.prepare(`
      INSERT INTO portfolio_projects (portfolio_id, title, description, tech_stack, project_url, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(portfolio.id, title, description || null, tech_stack || null, project_url || null, status || 'completed');
    res.json({ id: r.lastInsertRowid, message: 'Project added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/my/projects/:id', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const proj = db.prepare("SELECT id FROM portfolio_projects WHERE id=? AND portfolio_id=?").get(req.params.id, portfolio.id);
    if (!proj) return res.status(404).json({ error: 'Project not found.' });
    db.prepare("DELETE FROM portfolio_projects WHERE id=?").run(req.params.id);
    res.json({ message: 'Project deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/my/achievements', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const achievements = db.prepare("SELECT * FROM portfolio_achievements WHERE portfolio_id = ? ORDER BY date DESC, created_at DESC").all(portfolio.id);
    res.json(achievements);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/my/achievements', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const { type, title, description, date } = req.body;
    if (!type || !title) return res.status(400).json({ error: 'Type and title are required.' });
    const r = db.prepare(`
      INSERT INTO portfolio_achievements (portfolio_id, type, title, description, date, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `).run(portfolio.id, type, title, description || null, date || null);
    res.json({ id: r.lastInsertRowid, message: 'Achievement added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/my/achievements/:id', authenticate, (req, res) => {
  try {
    const portfolio = ensurePortfolio(req.user.id);
    const ach = db.prepare("SELECT id FROM portfolio_achievements WHERE id=? AND portfolio_id=?").get(req.params.id, portfolio.id);
    if (!ach) return res.status(404).json({ error: 'Achievement not found.' });
    db.prepare("DELETE FROM portfolio_achievements WHERE id=?").run(req.params.id);
    res.json({ message: 'Achievement deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:student_id', authenticate, authorize('admin', 'faculty', 'hod', 'placement'), (req, res) => {
  try {
    const portfolio = db.prepare(`
      SELECT p.*, u.name as student_name, u.email, u.roll_number
      FROM portfolios p LEFT JOIN users u ON p.student_id = u.id
      WHERE p.student_id = ?
    `).get(req.params.student_id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found.' });
    const projects = db.prepare("SELECT * FROM portfolio_projects WHERE portfolio_id = ? ORDER BY created_at DESC").all(portfolio.id);
    const achievements = db.prepare("SELECT * FROM portfolio_achievements WHERE portfolio_id = ? ORDER BY date DESC").all(portfolio.id);
    res.json({ ...portfolio, projects, achievements });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
