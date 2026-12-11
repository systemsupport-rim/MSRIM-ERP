import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Package, Plus, ArrowDownCircle, ArrowUpCircle, AlertTriangle, Pencil, X } from 'lucide-react';

const CATEGORIES = ['lab_equipment', 'stationery', 'furniture', 'it_assets', 'sports', 'books', 'other'];
const CAT_COLORS = {
  lab_equipment: 'bg-blue-100 text-blue-700',
  stationery: 'bg-yellow-100 text-yellow-700',
  furniture: 'bg-orange-100 text-orange-700',
  it_assets: 'bg-purple-100 text-purple-700',
  sports: 'bg-green-100 text-green-700',
  books: 'bg-indigo-100 text-indigo-700',
  other: 'bg-gray-100 text-gray-700',
};
const TYPE_COLORS = { in: 'bg-green-100 text-green-700', out: 'bg-red-100 text-red-700', adjustment: 'bg-yellow-100 text-yellow-700' };

export default function Inventory() {
  const { user } = useAuth();
  const canManage = ['admin', 'accounts', 'registrar'].includes(user.role);
  const [tab, setTab] = useState('items');
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showAddItem, setShowAddItem] = useState(false);
  const [showTxn, setShowTxn] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ name: '', category: 'lab_equipment', quantity: '', unit: 'units', location: '', min_stock: '0', supplier: '', unit_cost: '0' });
  const [txnForm, setTxnForm] = useState({ item_id: '', type: 'in', quantity: '', reference: '', notes: '' });

  useEffect(() => { fetchAll(); }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [i, t, s] = await Promise.all([
        api.get('/inventory', { params: { search, category: categoryFilter } }),
        api.get('/inventory/transactions'),
        api.get('/inventory/stats'),
      ]);
      setItems(i.data); setTransactions(t.data); setStats(s.data);
    } finally { setLoading(false); }
  }

  async function handleAddItem(e) {
    e.preventDefault();
    try {
      await api.post('/inventory', form);
      toast.success('Item added'); setShowAddItem(false);
      setForm({ name: '', category: 'lab_equipment', quantity: '', unit: 'units', location: '', min_stock: '0', supplier: '', unit_cost: '0' });
      fetchAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleTxn(e) {
    e.preventDefault();
    try {
      await api.post('/inventory/transactions', txnForm);
      toast.success('Transaction recorded'); setShowTxn(false);
      setTxnForm({ item_id: '', type: 'in', quantity: '', reference: '', notes: '' });
      fetchAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Deactivate this item?')) return;
    try { await api.delete(`/inventory/${id}`); toast.success('Item deactivated'); fetchAll(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  const lowStockItems = items.filter(i => i.quantity <= i.min_stock);
  const tabs = [
    { id: 'items', label: 'Items' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'lowstock', label: `Low Stock${lowStockItems.length > 0 ? ` (${lowStockItems.length})` : ''}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Labs & Store Inventory</h1>
          <p className="text-gray-500 text-sm mt-1">Manage lab equipment, stationery, assets & more</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <button onClick={() => setShowTxn(true)} className="btn-primary flex items-center gap-2">
              <ArrowDownCircle size={16} /> Issue / Receive
            </button>
            <button onClick={() => setShowAddItem(true)} className="btn-primary flex items-center gap-2">
              <Plus size={16} /> Add Item
            </button>
          </div>
        )}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Items', value: stats.totalItems },
            { label: 'Total Value', value: `₹${Number(stats.totalValue).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
            { label: 'Low Stock', value: stats.lowStock, red: true },
            { label: 'Categories', value: stats.categories },
          ].map(s => (
            <div key={s.label} className="card">
              <p className="text-gray-500 text-sm">{s.label}</p>
              <p className={`text-3xl font-bold ${s.red && s.value > 0 ? 'text-red-600' : 'text-msrim-blue'}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Search/filter row */}
      {tab === 'items' && (
        <div className="flex gap-3">
          <input className="input flex-1" placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchAll()} />
          <select className="input w-48" value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); }}>
            <option value="">All Categories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </select>
          <button className="btn-primary" onClick={fetchAll}>Search</button>
        </div>
      )}

      {loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (
        <>
          {/* Items Tab */}
          {tab === 'items' && (
            <div className="card p-0 overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    {['Name', 'Category', 'Qty', 'Unit', 'Location', 'Unit Cost', 'Actions'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No items found.</td></tr>}
                  {items.map(item => (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${CAT_COLORS[item.category] || 'bg-gray-100 text-gray-700'}`}>
                          {item.category.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-semibold ${item.quantity <= item.min_stock ? 'text-red-600' : 'text-gray-900'}`}>
                          {item.quantity}
                          {item.quantity <= item.min_stock && <AlertTriangle size={12} className="inline ml-1 text-red-500" />}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-sm">{item.unit}</td>
                      <td className="px-4 py-3 text-gray-500 text-sm">{item.location || '—'}</td>
                      <td className="px-4 py-3 text-gray-700">₹{Number(item.unit_cost).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3">
                        {canManage && (
                          <div className="flex items-center gap-2">
                            <button onClick={() => setEditItem(item)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(item.id)} className="text-red-500 hover:text-red-700 text-xs">Remove</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Transactions Tab */}
          {tab === 'transactions' && (
            <div className="card p-0 overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    {['Date', 'Item', 'Type', 'Qty', 'Reference', 'By'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transactions.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400">No transactions.</td></tr>}
                  {transactions.map(t => (
                    <tr key={t.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-500">{new Date(t.created_at).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-3 font-medium">{t.item_name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[t.type] || 'bg-gray-100 text-gray-700'}`}>
                          {t.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">{t.quantity}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{t.reference || '—'}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{t.user_name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Low Stock Tab */}
          {tab === 'lowstock' && (
            <div className="space-y-3">
              {lowStockItems.length === 0 && (
                <div className="card text-center py-10 text-green-600 font-medium">All items are adequately stocked.</div>
              )}
              {lowStockItems.map(item => (
                <div key={item.id} className="card flex items-center justify-between border-l-4 border-red-400">
                  <div>
                    <p className="font-semibold text-gray-900">{item.name}</p>
                    <p className="text-sm text-gray-500">{item.location || 'No location'} · {item.supplier || 'No supplier'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-red-600 font-bold text-xl">{item.quantity} {item.unit}</p>
                    <p className="text-xs text-gray-400">Min: {item.min_stock}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Edit Item Modal */}
      {editItem && (
        <EditInventoryModal item={editItem} onClose={() => { setEditItem(null); fetchAll(); }} />
      )}

      {/* Add Item Modal */}
      {showAddItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
            <h2 className="text-lg font-bold mb-4">Add Inventory Item</h2>
            <form onSubmit={handleAddItem} className="space-y-3">
              <input className="input w-full" placeholder="Item Name *" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              <select className="input w-full" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input className="input" placeholder="Initial Quantity" type="number" min="0" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
                <input className="input" placeholder="Unit (e.g. units, pcs)" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input className="input" placeholder="Min Stock Level" type="number" min="0" value={form.min_stock} onChange={e => setForm({ ...form, min_stock: e.target.value })} />
                <input className="input" placeholder="Unit Cost (₹)" type="number" min="0" value={form.unit_cost} onChange={e => setForm({ ...form, unit_cost: e.target.value })} />
              </div>
              <input className="input w-full" placeholder="Location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
              <input className="input w-full" placeholder="Supplier" value={form.supplier} onChange={e => setForm({ ...form, supplier: e.target.value })} />
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">Add Item</button>
                <button type="button" onClick={() => setShowAddItem(false)} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue/Receive Modal */}
      {showTxn && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-bold mb-4">Record Transaction</h2>
            <form onSubmit={handleTxn} className="space-y-3">
              <select className="input w-full" value={txnForm.item_id} onChange={e => setTxnForm({ ...txnForm, item_id: e.target.value })} required>
                <option value="">Select Item *</option>
                {items.map(i => <option key={i.id} value={i.id}>{i.name} (Stock: {i.quantity})</option>)}
              </select>
              <select className="input w-full" value={txnForm.type} onChange={e => setTxnForm({ ...txnForm, type: e.target.value })}>
                <option value="in">Receive (In)</option>
                <option value="out">Issue (Out)</option>
                <option value="adjustment">Adjustment (Set Qty)</option>
              </select>
              <input className="input w-full" placeholder="Quantity *" type="number" min="1" value={txnForm.quantity} onChange={e => setTxnForm({ ...txnForm, quantity: e.target.value })} required />
              <input className="input w-full" placeholder="Reference / PO No." value={txnForm.reference} onChange={e => setTxnForm({ ...txnForm, reference: e.target.value })} />
              <textarea className="input w-full" placeholder="Notes" rows={2} value={txnForm.notes} onChange={e => setTxnForm({ ...txnForm, notes: e.target.value })} />
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">Submit</button>
                <button type="button" onClick={() => setShowTxn(false)} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function EditInventoryModal({ item, onClose }) {
  const [form, setForm] = useState({
    name: item.name || '',
    category: item.category || 'lab_equipment',
    unit: item.unit || 'units',
    quantity: item.quantity ?? '',
    reorder_level: item.min_stock ?? '',
    location: item.location || '',
  });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/inventory/items/${item.id}`, form);
      toast.success('Item updated!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to update item'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Edit Inventory Item</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input required className="input w-full" placeholder="Item Name *" value={form.name} onChange={e => set('name', e.target.value)} />
          <select className="input w-full" value={form.category} onChange={e => set('category', e.target.value)}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input className="input" placeholder="Quantity" type="number" min="0" value={form.quantity} onChange={e => set('quantity', e.target.value)} />
            <input className="input" placeholder="Unit (e.g. units, pcs)" value={form.unit} onChange={e => set('unit', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input className="input" placeholder="Reorder Level" type="number" min="0" value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} />
            <input className="input" placeholder="Location" value={form.location} onChange={e => set('location', e.target.value)} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving...' : 'Save Changes'}</button>
            <button type="button" onClick={onClose} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
