const express = require('express');
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

// GET /stats
router.get('/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as c FROM inventory_items WHERE status = \'active\'').get();
  const value = db.prepare('SELECT COALESCE(SUM(quantity * unit_cost), 0) as v FROM inventory_items WHERE status = \'active\'').get();
  const lowStock = db.prepare('SELECT COUNT(*) as c FROM inventory_items WHERE status = \'active\' AND quantity <= min_stock').get();
  const cats = db.prepare('SELECT COUNT(DISTINCT category) as c FROM inventory_items WHERE status = \'active\'').get();
  res.json({ totalItems: total.c, totalValue: value.v, lowStock: lowStock.c, categories: cats.c });
});

// GET /transactions
router.get('/transactions', (req, res) => {
  const rows = db.prepare(`
    SELECT it.*, ii.name as item_name, u.name as user_name
    FROM inventory_transactions it
    JOIN inventory_items ii ON it.item_id = ii.id
    LEFT JOIN users u ON it.user_id = u.id
    ORDER BY it.created_at DESC
    LIMIT 200
  `).all();
  res.json(rows);
});

// POST /transactions
router.post('/transactions', authorize('admin', 'accounts', 'registrar', 'faculty'), (req, res) => {
  const { item_id, type, quantity, reference, notes } = req.body;
  if (!item_id || !type || !quantity) return res.status(400).json({ error: 'item_id, type, quantity required.' });
  const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(item_id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });

  let newQty = item.quantity;
  if (type === 'in') newQty += parseInt(quantity);
  else if (type === 'out') {
    if (item.quantity < quantity) return res.status(400).json({ error: 'Insufficient stock.' });
    newQty -= parseInt(quantity);
  } else if (type === 'adjustment') {
    newQty = parseInt(quantity);
  }

  const result = db.prepare(
    'INSERT INTO inventory_transactions (item_id, type, quantity, reference, notes, user_id) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(item_id, type, quantity, reference || '', notes || '', req.user.id);
  db.prepare('UPDATE inventory_items SET quantity = ? WHERE id = ?').run(newQty, item_id);
  res.status(201).json({ id: result.lastInsertRowid, new_quantity: newQty });
});

// GET /
router.get('/', (req, res) => {
  const { category, search } = req.query;
  let q = 'SELECT * FROM inventory_items WHERE 1=1';
  const params = [];
  if (category) { q += ' AND category = ?'; params.push(category); }
  if (search) { q += ' AND (name LIKE ? OR supplier LIKE ? OR location LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  q += ' ORDER BY name ASC';
  res.json(db.prepare(q).all(...params));
});

// POST /
router.post('/', authorize('admin', 'accounts', 'registrar'), (req, res) => {
  const { name, category, quantity, unit, location, min_stock, supplier, unit_cost } = req.body;
  if (!name || !category) return res.status(400).json({ error: 'name and category required.' });
  const result = db.prepare(
    'INSERT INTO inventory_items (name, category, quantity, unit, location, min_stock, supplier, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(name, category, quantity || 0, unit || 'units', location || '', min_stock || 0, supplier || '', unit_cost || 0);
  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /:id
router.put('/:id', authorize('admin', 'accounts', 'registrar'), (req, res) => {
  const { name, category, unit, location, min_stock, supplier, unit_cost, status } = req.body;
  db.prepare(
    'UPDATE inventory_items SET name=?, category=?, unit=?, location=?, min_stock=?, supplier=?, unit_cost=?, status=? WHERE id=?'
  ).run(name, category, unit || 'units', location || '', min_stock || 0, supplier || '', unit_cost || 0, status || 'active', req.params.id);
  res.json({ message: 'Updated.' });
});

// DELETE /:id
router.delete('/:id', authorize('admin'), (req, res) => {
  db.prepare('UPDATE inventory_items SET status = \'inactive\' WHERE id = ?').run(req.params.id);
  res.json({ message: 'Item deactivated.' });
});

module.exports = router;
