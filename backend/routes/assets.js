const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

function genAssetCode(category) {
  const PREFIX = { it_equipment:'IT', furniture:'FUR', lab_equipment:'LAB', vehicle:'VEH', office_equipment:'OFF', electrical:'ELC', building_fixture:'BLD', other:'OTH' };
  const prefix = PREFIX[category] || 'AST';
  const year = new Date().getFullYear();
  const count = db.prepare("SELECT COUNT(*) as c FROM assets WHERE asset_code LIKE ?").get(`MSRIM-${prefix}-${year}-%`).c;
  return `MSRIM-${prefix}-${year}-${String(count + 1).padStart(4, '0')}`;
}

router.get('/stats', authenticate, (req, res) => {
  try {
    const total = db.prepare("SELECT COUNT(*) as c FROM assets").get().c;
    const active = db.prepare("SELECT COUNT(*) as c FROM assets WHERE status='active'").get().c;
    const maintenance = db.prepare("SELECT COUNT(*) as c FROM assets WHERE status='under_maintenance'").get().c;
    const totalValue = db.prepare("SELECT COALESCE(SUM(purchase_cost),0) as v FROM assets WHERE status!='disposed'").get().v;
    const pendingMaint = db.prepare("SELECT COUNT(*) as c FROM asset_maintenance WHERE status IN ('pending','in_progress')").get().c;
    const byCategory = db.prepare("SELECT category, COUNT(*) as cnt FROM assets GROUP BY category").all();
    res.json({ total, active, maintenance, totalValue, pendingMaint, byCategory });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/', authenticate, (req, res) => {
  try {
    const { category, status, department, q } = req.query;
    let sql = "SELECT a.*, u.name as assigned_to_name FROM assets a LEFT JOIN users u ON a.assigned_to=u.id WHERE 1=1";
    const p = [];
    if (category) { sql += ' AND a.category=?'; p.push(category); }
    if (status) { sql += ' AND a.status=?'; p.push(status); }
    if (department) { sql += ' AND a.department=?'; p.push(department); }
    if (q) { sql += ' AND (a.name LIKE ? OR a.asset_code LIKE ? OR a.serial_number LIKE ?)'; p.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY a.category, a.name LIMIT 500';
    res.json(db.prepare(sql).all(...p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', authenticate, (req, res) => {
  try {
    const asset = db.prepare("SELECT a.*, u.name as assigned_to_name FROM assets a LEFT JOIN users u ON a.assigned_to=u.id WHERE a.id=?").get(req.params.id);
    if (!asset) return res.status(404).json({ error: 'Not found.' });
    const maintenance = db.prepare("SELECT am.*, u.name as reported_by_name FROM asset_maintenance am LEFT JOIN users u ON am.reported_by=u.id WHERE am.asset_id=? ORDER BY am.created_at DESC").all(req.params.id);
    res.json({ asset, maintenance });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { name, category, sub_category, department, location, purchase_date, purchase_cost, vendor, invoice_number, warranty_expiry, useful_life_years, serial_number, assigned_to, notes } = req.body;
    if (!name || !category) return res.status(400).json({ error: 'name and category required.' });
    const asset_code = genAssetCode(category);
    const current_value = purchase_cost || 0;
    const r = db.prepare("INSERT INTO assets (asset_code,name,category,sub_category,department,location,purchase_date,purchase_cost,current_value,vendor,invoice_number,warranty_expiry,useful_life_years,serial_number,assigned_to,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(asset_code, name, category, sub_category || null, department || null, location || null, purchase_date || null, purchase_cost || 0, current_value, vendor || null, invoice_number || null, warranty_expiry || null, useful_life_years || 5, serial_number || null, assigned_to || null, notes || null);
    res.json({ id: r.lastInsertRowid, asset_code, message: 'Asset registered.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const f = req.body;
    db.prepare("UPDATE assets SET name=COALESCE(?,name),sub_category=COALESCE(?,sub_category),department=COALESCE(?,department),location=COALESCE(?,location),status=COALESCE(?,status),assigned_to=COALESCE(?,assigned_to),warranty_expiry=COALESCE(?,warranty_expiry),current_value=COALESCE(?,current_value),notes=COALESCE(?,notes) WHERE id=?")
      .run(f.name ?? null, f.sub_category ?? null, f.department ?? null, f.location ?? null, f.status ?? null, f.assigned_to ?? null, f.warranty_expiry ?? null, f.current_value ?? null, f.notes ?? null, req.params.id);
    res.json({ message: 'Asset updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("UPDATE assets SET status='disposed' WHERE id=?").run(req.params.id);
    res.json({ message: 'Asset marked as disposed.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Maintenance
router.post('/:id/maintenance', authenticate, (req, res) => {
  try {
    const { maintenance_type, description, scheduled_date, cost, vendor } = req.body;
    const r = db.prepare("INSERT INTO asset_maintenance (asset_id,maintenance_type,reported_by,description,scheduled_date,cost,vendor) VALUES (?,?,?,?,?,?,?)")
      .run(req.params.id, maintenance_type || 'repair', req.user.id, description || null, scheduled_date || null, cost || null, vendor || null);
    db.prepare("UPDATE assets SET status='under_maintenance' WHERE id=?").run(req.params.id);
    res.json({ id: r.lastInsertRowid, message: 'Maintenance request raised.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/maintenance/:mid', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { status, completed_date, cost } = req.body;
    db.prepare("UPDATE asset_maintenance SET status=COALESCE(?,status),completed_date=COALESCE(?,completed_date),cost=COALESCE(?,cost) WHERE id=?")
      .run(status ?? null, completed_date ?? null, cost ?? null, req.params.mid);
    if (status === 'completed') {
      const m = db.prepare("SELECT asset_id FROM asset_maintenance WHERE id=?").get(req.params.mid);
      if (m) db.prepare("UPDATE assets SET status='active' WHERE id=?").run(m.asset_id);
    }
    res.json({ message: 'Maintenance updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/maintenance/pending', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const list = db.prepare(`
      SELECT am.*, a.name as asset_name, a.asset_code, a.location, u.name as reported_by_name
      FROM asset_maintenance am JOIN assets a ON am.asset_id=a.id LEFT JOIN users u ON am.reported_by=u.id
      WHERE am.status IN ('pending','in_progress') ORDER BY am.created_at DESC
    `).all();
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
