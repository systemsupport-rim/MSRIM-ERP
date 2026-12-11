const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const teams       = db.prepare("SELECT COUNT(*) as c FROM sports_teams WHERE status='active'").get().c;
    const tournaments = db.prepare("SELECT COUNT(*) as c FROM sports_tournaments WHERE status IN ('upcoming','ongoing')").get().c;
    const facilities  = db.prepare("SELECT COUNT(*) as c FROM sports_facilities WHERE status='available'").get().c;
    res.json({ activeTeams: teams, activeTournaments: tournaments, availableFacilities: facilities });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/teams', authenticate, (req, res) => {
  try {
    const teams = db.prepare("SELECT * FROM sports_teams ORDER BY sport, name").all();
    res.json(teams);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/teams', authenticate, authorize('admin', 'registrar', 'hod', 'faculty'), (req, res) => {
  try {
    const { name, sport, category, coach_name, captain_name, members_count } = req.body;
    if (!name || !sport) return res.status(400).json({ error: 'Name and sport are required.' });
    const r = db.prepare(`
      INSERT INTO sports_teams (name,sport,category,coach_name,captain_name,members_count)
      VALUES (?,?,?,?,?,?)
    `).run(name, sport, category||'intercollegiate', coach_name, captain_name, members_count||0);
    res.json({ id: r.lastInsertRowid, message: 'Team created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/teams/:id', authenticate, authorize('admin', 'registrar', 'hod', 'faculty'), (req, res) => {
  try {
    const { name, sport, category, coach_name, captain_name, members_count, status } = req.body;
    db.prepare(`UPDATE sports_teams SET name=COALESCE(?,name), sport=COALESCE(?,sport), category=COALESCE(?,category),
      coach_name=COALESCE(?,coach_name), captain_name=COALESCE(?,captain_name),
      members_count=COALESCE(?,members_count), status=COALESCE(?,status) WHERE id=?`)
      .run(name??null, sport??null, category??null, coach_name??null, captain_name??null, members_count??null, status??null, req.params.id);
    res.json({ message: 'Team updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/teams/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare('DELETE FROM sports_teams WHERE id=?').run(req.params.id);
    res.json({ message: 'Team deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/tournaments', authenticate, (req, res) => {
  try {
    const tournaments = db.prepare("SELECT * FROM sports_tournaments ORDER BY start_date DESC").all();
    res.json(tournaments);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/tournaments', authenticate, authorize('admin', 'registrar', 'hod', 'faculty'), (req, res) => {
  try {
    const { name, sport, start_date, end_date, venue, level } = req.body;
    if (!name) return res.status(400).json({ error: 'Tournament name is required.' });
    const r = db.prepare(`
      INSERT INTO sports_tournaments (name,sport,start_date,end_date,venue,level)
      VALUES (?,?,?,?,?,?)
    `).run(name, sport, start_date, end_date, venue, level||'intercollegiate');
    res.json({ id: r.lastInsertRowid, message: 'Tournament created.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/tournaments/:id', authenticate, authorize('admin', 'registrar', 'hod', 'faculty'), (req, res) => {
  try {
    const { name, sport, start_date, end_date, venue, level, status, result } = req.body;
    db.prepare(`UPDATE sports_tournaments SET name=COALESCE(?,name), sport=COALESCE(?,sport),
      start_date=COALESCE(?,start_date), end_date=COALESCE(?,end_date), venue=COALESCE(?,venue),
      level=COALESCE(?,level), status=COALESCE(?,status), result=COALESCE(?,result) WHERE id=?`)
      .run(name??null, sport??null, start_date??null, end_date??null, venue??null, level??null, status??null, result??null, req.params.id);
    res.json({ message: 'Tournament updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/tournaments/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare('DELETE FROM sports_tournaments WHERE id=?').run(req.params.id);
    res.json({ message: 'Tournament deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/facilities', authenticate, (req, res) => {
  try {
    const facilities = db.prepare("SELECT * FROM sports_facilities ORDER BY name").all();
    res.json(facilities);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/facilities', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, facility_type, capacity, location } = req.body;
    if (!name) return res.status(400).json({ error: 'Facility name is required.' });
    const r = db.prepare(`
      INSERT INTO sports_facilities (name,facility_type,capacity,location)
      VALUES (?,?,?,?)
    `).run(name, facility_type, capacity||null, location);
    res.json({ id: r.lastInsertRowid, message: 'Facility added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/facilities/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, facility_type, capacity, location, status } = req.body;
    db.prepare(`UPDATE sports_facilities SET name=COALESCE(?,name), facility_type=COALESCE(?,facility_type),
      capacity=COALESCE(?,capacity), location=COALESCE(?,location), status=COALESCE(?,status) WHERE id=?`)
      .run(name??null, facility_type??null, capacity??null, location??null, status??null, req.params.id);
    res.json({ message: 'Facility updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/facilities/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    db.prepare('DELETE FROM sports_facilities WHERE id=?').run(req.params.id);
    res.json({ message: 'Facility deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
