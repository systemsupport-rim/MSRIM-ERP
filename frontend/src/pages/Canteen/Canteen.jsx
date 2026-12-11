import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { ShoppingCart, Plus, X, Coffee, Utensils, Pencil } from 'lucide-react';

const CATEGORIES = ['breakfast', 'lunch', 'snacks', 'beverages', 'dinner'];
const ORDER_STATUS_COLORS = {
  pending: 'px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700',
  confirmed: 'px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700',
  ready: 'px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700',
  delivered: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  cancelled: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
};

export default function Canteen() {
  const { user } = useAuth();
  const [tab, setTab] = useState('menu');
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [filterCat, setFilterCat] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [orderQty, setOrderQty] = useState({});

  const canManage = ['admin', 'registrar'].includes(user.role);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [m, o, s] = await Promise.all([
        api.get('/canteen/menu'),
        api.get('/canteen/orders'),
        api.get('/canteen/stats'),
      ]);
      setMenu(m.data);
      setOrders(o.data);
      setStats(s.data);
    } catch { /* silent */ }
  }

  async function handleOrder(item) {
    const qty = parseInt(orderQty[item.id] || 1);
    try {
      await api.post('/canteen/orders', { item_id: item.id, quantity: qty });
      toast.success(`Ordered ${qty}x ${item.name}`);
      setOrderQty(q => ({ ...q, [item.id]: 1 }));
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed to place order'); }
  }

  async function handleStatusUpdate(orderId, status) {
    try {
      await api.put(`/canteen/orders/${orderId}/status`, { status });
      toast.success('Status updated.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDeleteItem(id) {
    if (!confirm('Delete this menu item?')) return;
    try {
      await api.delete(`/canteen/menu/${id}`);
      toast.success('Item deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleToggleAvailable(item) {
    try {
      await api.put(`/canteen/menu/${item.id}`, { available: item.available ? 0 : 1 });
      toast.success('Availability updated.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const filteredMenu = filterCat ? menu.filter(i => i.category === filterCat) : menu;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Canteen Management</h1>
          <p className="text-gray-500 text-sm mt-1">Food menu, orders and daily operations</p>
        </div>
        {canManage && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" /> Add Item
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Menu Items</p><p className="text-3xl font-bold text-msrim-blue">{stats.menuCount}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Orders Today</p><p className="text-3xl font-bold text-blue-600">{stats.todayOrders}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Revenue Today</p><p className="text-3xl font-bold text-green-600">₹{Number(stats.revenueToday).toFixed(2)}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {[['menu', 'Menu'], ['orders', canManage ? 'All Orders' : 'My Orders']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {tab === 'menu' && (
        <>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setFilterCat('')} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${!filterCat ? 'bg-msrim-blue text-white' : 'bg-gray-100 text-gray-600'}`}>All</button>
            {CATEGORIES.map(c => (
              <button key={c} onClick={() => setFilterCat(c)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize ${filterCat === c ? 'bg-msrim-blue text-white' : 'bg-gray-100 text-gray-600'}`}>{c}</button>
            ))}
          </div>

          {filteredMenu.length === 0 ? (
            <div className="card text-center py-16 text-gray-400">
              <Utensils className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No items found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMenu.map(item => (
                <div key={item.id} className={`card flex flex-col gap-3 ${!item.available ? 'opacity-60' : ''}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{item.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700 capitalize">{item.category}</span>
                    </div>
                    <span className="text-lg font-bold text-msrim-blue">₹{item.price}</span>
                  </div>
                  {!item.available && <p className="text-xs text-red-500 font-medium">Not available</p>}
                  <div className="flex items-center gap-2 mt-auto pt-2 border-t border-gray-100">
                    {item.available && !canManage && (
                      <>
                        <input type="number" min="1" max="10" value={orderQty[item.id] || 1}
                          onChange={e => setOrderQty(q => ({ ...q, [item.id]: e.target.value }))}
                          className="input w-16 text-center py-1 text-sm" />
                        <button onClick={() => handleOrder(item)} className="btn-primary py-1 px-3 text-sm flex-1">
                          <ShoppingCart className="w-3.5 h-3.5" /> Order
                        </button>
                      </>
                    )}
                    {canManage && (
                      <>
                        <button onClick={() => handleToggleAvailable(item)}
                          className={`text-xs px-3 py-1.5 rounded-lg font-medium ${item.available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                          {item.available ? 'Available' : 'Unavailable'}
                        </button>
                        <button onClick={() => setEditItem(item)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteItem(item.id)} className="text-xs px-3 py-1.5 rounded-lg bg-red-100 text-red-700 font-medium ml-auto">Delete</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'orders' && (
        <div className="card overflow-auto">
          {orders.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Coffee className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No orders yet.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {canManage && <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>}
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Item</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Qty</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Amount</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Time</th>
                  {canManage && <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map(o => (
                  <tr key={o.id} className="hover:bg-gray-50">
                    {canManage && <td className="px-4 py-3 text-sm">{o.student_name || '—'}</td>}
                    <td className="px-4 py-3 text-sm font-medium">{o.item_name}</td>
                    <td className="px-4 py-3 text-sm">{o.quantity}</td>
                    <td className="px-4 py-3 text-sm font-semibold">₹{Number(o.total_amount).toFixed(2)}</td>
                    <td className="px-4 py-3"><span className={ORDER_STATUS_COLORS[o.status] || ORDER_STATUS_COLORS.pending}>{o.status}</span></td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(o.ordered_at).toLocaleTimeString()}</td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <select value={o.status} onChange={e => handleStatusUpdate(o.id, e.target.value)}
                          className="input text-xs py-1 w-32">
                          {['pending','confirmed','ready','delivered','cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {showAdd && <AddMenuModal onClose={() => { setShowAdd(false); loadAll(); }} />}
      {editItem && <EditMenuModal item={editItem} onClose={() => { setEditItem(null); loadAll(); }} />}
    </div>
  );
}

function EditMenuModal({ item, onClose }) {
  const [form, setForm] = useState({
    name: item.name || '',
    category: item.category || 'lunch',
    price: item.price || '',
    description: item.description || '',
    is_available: item.available ? 1 : 0,
  });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/canteen/menu/${item.id}`, { ...form, price: parseFloat(form.price) });
      toast.success('Menu item updated!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to update'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Edit Menu Item</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Item Name *</label>
            <input required value={form.name} onChange={e => set('name', e.target.value)} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Category *</label>
            <select required value={form.category} onChange={e => set('category', e.target.value)} className="input w-full">
              {['breakfast', 'lunch', 'snacks', 'beverages', 'dinner'].map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Price (₹) *</label>
            <input required type="number" min="0" step="0.5" value={form.price} onChange={e => set('price', e.target.value)} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} className="input w-full" rows={2} />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="is_available" checked={form.is_available === 1} onChange={e => set('is_available', e.target.checked ? 1 : 0)} />
            <label htmlFor="is_available" className="text-sm font-medium">Available</label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddMenuModal({ onClose }) {
  const [form, setForm] = useState({ name: '', category: 'lunch', price: '' });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/canteen/menu', { ...form, price: parseFloat(form.price) });
      toast.success('Menu item added!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Add Menu Item</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Item Name *</label>
            <input required value={form.name} onChange={e => set('name', e.target.value)} className="input w-full" placeholder="e.g. Idli Vada" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Category *</label>
            <select required value={form.category} onChange={e => set('category', e.target.value)} className="input w-full">
              {['breakfast','lunch','snacks','beverages','dinner'].map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Price (₹) *</label>
            <input required type="number" min="0" step="0.5" value={form.price} onChange={e => set('price', e.target.value)} className="input w-full" placeholder="25" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Adding…' : 'Add Item'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
