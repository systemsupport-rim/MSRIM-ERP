const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, (req, res) => {
  try {
    const menuCount  = db.prepare("SELECT COUNT(*) as c FROM canteen_menu WHERE available=1").get().c;
    const today      = new Date().toISOString().slice(0, 10);
    const todayOrders = db.prepare("SELECT COUNT(*) as c FROM canteen_orders WHERE DATE(ordered_at)=?").get(today).c;
    const revenue    = db.prepare("SELECT COALESCE(SUM(total_amount),0) as r FROM canteen_orders WHERE DATE(ordered_at)=? AND status!='cancelled'").get(today).r;
    res.json({ menuCount, todayOrders, revenueToday: revenue });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/menu', authenticate, (req, res) => {
  try {
    const { category } = req.query;
    let sql = "SELECT * FROM canteen_menu";
    const params = [];
    if (category) { sql += " WHERE category=?"; params.push(category); }
    sql += " ORDER BY category, name";
    res.json(db.prepare(sql).all(...params));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/menu', authenticate, authorize('admin'), (req, res) => {
  try {
    const { name, category, price } = req.body;
    if (!name || !category || price == null) return res.status(400).json({ error: 'name, category and price are required.' });
    const r = db.prepare("INSERT INTO canteen_menu (name,category,price) VALUES (?,?,?)").run(name, category, price);
    res.json({ id: r.lastInsertRowid, message: 'Item added.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/menu/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    const { name, category, price, available } = req.body;
    db.prepare("UPDATE canteen_menu SET name=COALESCE(?,name), category=COALESCE(?,category), price=COALESCE(?,price), available=COALESCE(?,available) WHERE id=?")
      .run(name ?? null, category ?? null, price ?? null, available ?? null, req.params.id);
    res.json({ message: 'Item updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/menu/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    db.prepare("DELETE FROM canteen_menu WHERE id=?").run(req.params.id);
    res.json({ message: 'Item deleted.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/orders', authenticate, (req, res) => {
  try {
    const isAdmin = ['admin', 'registrar'].includes(req.user.role);
    if (isAdmin) {
      const orders = db.prepare(`
        SELECT o.*, u.name as student_name
        FROM canteen_orders o LEFT JOIN users u ON o.student_id=u.id
        ORDER BY o.ordered_at DESC LIMIT 200
      `).all();
      res.json(orders);
    } else {
      const orders = db.prepare("SELECT * FROM canteen_orders WHERE student_id=? ORDER BY ordered_at DESC").all(req.user.id);
      res.json(orders);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/orders', authenticate, (req, res) => {
  try {
    const { item_id, quantity } = req.body;
    if (!item_id || !quantity) return res.status(400).json({ error: 'item_id and quantity are required.' });
    const item = db.prepare("SELECT * FROM canteen_menu WHERE id=? AND available=1").get(item_id);
    if (!item) return res.status(404).json({ error: 'Item not available.' });
    const total = item.price * quantity;
    const r = db.prepare("INSERT INTO canteen_orders (student_id,item_name,quantity,total_amount) VALUES (?,?,?,?)")
      .run(req.user.id, item.name, quantity, total);
    res.json({ id: r.lastInsertRowid, message: 'Order placed.', total_amount: total });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/orders/:id/status', authenticate, authorize('admin', 'registrar'), (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required.' });
    db.prepare("UPDATE canteen_orders SET status=? WHERE id=?").run(status, req.params.id);
    res.json({ message: 'Status updated.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
