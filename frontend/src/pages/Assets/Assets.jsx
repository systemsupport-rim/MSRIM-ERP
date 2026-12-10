import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Package, Plus, Wrench, QrCode, AlertTriangle, TrendingDown } from 'lucide-react';

const CATEGORIES = ['it_equipment','furniture','lab_equipment','vehicle','office_equipment','electrical','building_fixture','other'];
const CAT_LABELS = { it_equipment:'IT Equipment', furniture:'Furniture', lab_equipment:'Lab Equipment', vehicle:'Vehicle', office_equipment:'Office Equipment', electrical:'Electrical', building_fixture:'Building Fixture', other:'Other' };
const STATUS_COLORS = { active:'bg-green-100 text-green-700', under_maintenance:'bg-yellow-100 text-yellow-700', disposed:'bg-red-100 text-red-700', lost:'bg-orange-100 text-orange-700', transferred:'bg-blue-100 text-blue-700' };
const MAINT_COLORS = { pending:'bg-yellow-100 text-yellow-700', in_progress:'bg-blue-100 text-blue-700', completed:'bg-green-100 text-green-700', cancelled:'bg-gray-100 text-gray-600' };
const fmt = n => n != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—';

export default function Assets() {
  const { user } = useAuth();
  const [tab, setTab] = useState('register');
  const [assets, setAssets] = useState([]);
  const [stats, setStats] = useState(null);
  const [pending, setPending] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showMaint, setShowMaint] = useState(false);
  const [form, setForm] = useState({});
  const [filters, setFilters] = useState({ category: '', status: '', q: '' });

  const isAdmin = ['admin', 'registrar'].includes(user.role);

  useEffect(() => { loadAll(); }, [filters]);

  async function loadAll() {
    try {
      const params = new URLSearchParams();
      if (filters.category) params.set('category', filters.category);
      if (filters.status) params.set('status', filters.status);
      if (filters.q) params.set('q', filters.q);
      const [a, s, p] = await Promise.all([
        api.get(`/assets?${params}`),
        api.get('/assets/stats'),
        isAdmin ? api.get('/assets/maintenance/pending') : Promise.resolve({ data: [] }),
      ]);
      setAssets(a.data);
      setStats(s.data);
      setPending(p.data);
    } catch { /* silent */ }
  }

  async function openAsset(asset) {
    setSelected(asset);
    try {
      const r = await api.get(`/assets/${asset.id}`);
      setDetail(r.data);
    } catch { /* silent */ }
  }

  async function handleAdd(e) {
    e.preventDefault();
    try {
      const r = await api.post('/assets', form);
      toast.success(`Asset registered. Code: ${r.data.asset_code}`);
      setShowAdd(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleMaint(e) {
    e.preventDefault();
    try {
      await api.post(`/assets/${selected.id}/maintenance`, form);
      toast.success('Maintenance request raised. Asset marked under maintenance.');
      setShowMaint(false);
      setForm({});
      openAsset(selected);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleMaintStatus(mid, status) {
    try {
      await api.put(`/assets/maintenance/${mid}`, { status, completed_date: status === 'completed' ? new Date().toISOString().slice(0, 10) : undefined });
      toast.success(`Maintenance ${status}.`);
      loadAll();
      if (selected) openAsset(selected);
    } catch { toast.error('Failed'); }
  }

  async function handleStatusChange(id, status) {
    try {
      await api.put(`/assets/${id}`, { status });
      toast.success('Status updated.');
      loadAll();
      if (selected?.id === id) setSelected(a => ({ ...a, status }));
    } catch { toast.error('Failed'); }
  }

  const depreciation = (cost, life, purchaseDate) => {
    if (!cost || !life || !purchaseDate) return null;
    const years = (new Date() - new Date(purchaseDate)) / (365.25 * 24 * 3600 * 1000);
    const dep = Math.min(cost, Math.round((cost / life) * years));
    return { dep, current: Math.max(0, cost - dep), pct: Math.min(100, Math.round((dep / cost) * 100)) };
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Asset Management</h1>
          <p className="text-sm text-gray-500 mt-1">College asset register, maintenance tracking & depreciation</p>
        </div>
        {isAdmin && (
          <button onClick={() => { setShowAdd(true); setForm({ category: 'it_equipment', useful_life_years: 5 }); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"><Plus size={16}/> Register Asset</button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            ['Total Assets', stats.total, 'text-blue-600'],
            ['Active', stats.active, 'text-green-600'],
            ['Under Maintenance', stats.maintenance, 'text-yellow-600'],
            ['Total Value', fmt(stats.totalValue), 'text-purple-600'],
            ['Pending Maintenance', stats.pendingMaint, 'text-red-600'],
          ].map(([l, v, c]) => (
            <div key={l} className="bg-white rounded-xl border p-3 text-center">
              <p className="text-xs text-gray-500">{l}</p>
              <p className={`text-xl font-bold ${c} mt-1`}>{v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {['register', 'maintenance'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'register' ? 'Asset Register' : `Maintenance Requests${pending.length > 0 ? ` (${pending.length})` : ''}`}
          </button>
        ))}
      </div>

      {tab === 'register' && (
        <div className="flex gap-4">
          {/* Filters + List */}
          <div className="w-80 space-y-3">
            <input value={filters.q} onChange={e => setFilters(f => ({ ...f, q: e.target.value }))} placeholder="Search name, code, serial…" className="w-full border rounded-lg px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <select value={filters.category} onChange={e => setFilters(f => ({ ...f, category: e.target.value }))} className="flex-1 border rounded-lg px-2 py-1.5 text-xs">
                <option value="">All Categories</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{CAT_LABELS[c]}</option>)}
              </select>
              <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))} className="flex-1 border rounded-lg px-2 py-1.5 text-xs">
                <option value="">All Statuses</option>
                {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s} className="capitalize">{s.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div className="max-h-[calc(100vh-380px)] overflow-y-auto space-y-2">
              {assets.length === 0 ? (
                <div className="bg-white rounded-xl border p-6 text-center text-gray-400 text-sm">No assets found.</div>
              ) : assets.map(a => (
                <div key={a.id} onClick={() => openAsset(a)}
                  className={`bg-white rounded-xl border p-3 cursor-pointer hover:border-blue-300 transition-colors ${selected?.id === a.id ? 'border-blue-500' : ''}`}>
                  <div className="flex justify-between items-start">
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-gray-800 truncate">{a.name}</p>
                      <p className="text-xs text-gray-400">{a.asset_code}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ml-2 ${STATUS_COLORS[a.status]}`}>{a.status.replace('_', ' ')}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{CAT_LABELS[a.category]} · {a.location || '—'}</p>
                  {a.purchase_cost && <p className="text-xs text-blue-600 font-medium">{fmt(a.purchase_cost)}</p>}
                </div>
              ))}
            </div>
          </div>

          {/* Detail */}
          <div className="flex-1 bg-white rounded-xl border shadow-sm">
            {!detail ? (
              <div className="h-full flex items-center justify-center text-gray-300"><div className="text-center"><Package size={48} className="mx-auto mb-3 opacity-30"/><p>Select an asset</p></div></div>
            ) : (
              <div className="p-6 space-y-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">{detail.asset.name}</h2>
                    <p className="text-sm text-gray-500">{detail.asset.asset_code} · {CAT_LABELS[detail.asset.category]}</p>
                  </div>
                  <div className="flex gap-2">
                    {isAdmin && detail.asset.status === 'active' && (
                      <button onClick={() => { setShowMaint(true); setForm({ maintenance_type: 'repair' }); }} className="border border-yellow-400 text-yellow-700 px-3 py-1.5 rounded-lg text-sm hover:bg-yellow-50 flex items-center gap-1"><Wrench size={14}/> Maintenance</button>
                    )}
                    <span className={`px-3 py-1.5 rounded-lg text-xs font-medium ${STATUS_COLORS[detail.asset.status]}`}>{detail.asset.status.replace('_', ' ')}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  {[['Department', detail.asset.department], ['Location', detail.asset.location], ['Assigned To', detail.asset.assigned_to_name], ['Serial #', detail.asset.serial_number], ['Vendor', detail.asset.vendor], ['Invoice #', detail.asset.invoice_number], ['Purchase Date', detail.asset.purchase_date], ['Warranty Expiry', detail.asset.warranty_expiry]].map(([k, v]) => v && (
                    <div key={k} className="border-b pb-2">
                      <span className="text-gray-500">{k}: </span>
                      <span className="font-medium">{v}</span>
                    </div>
                  ))}
                </div>

                {detail.asset.purchase_cost && (() => {
                  const d = depreciation(detail.asset.purchase_cost, detail.asset.useful_life_years, detail.asset.purchase_date);
                  return d ? (
                    <div className="bg-orange-50 rounded-xl p-4">
                      <h3 className="text-sm font-semibold text-orange-700 mb-3 flex items-center gap-2"><TrendingDown size={16}/> Depreciation</h3>
                      <div className="flex gap-6 text-sm">
                        <div><p className="text-xs text-gray-500">Purchase Cost</p><p className="font-bold">{fmt(detail.asset.purchase_cost)}</p></div>
                        <div><p className="text-xs text-gray-500">Depreciated</p><p className="font-bold text-red-600">-{fmt(d.dep)}</p></div>
                        <div><p className="text-xs text-gray-500">Current Value</p><p className="font-bold text-green-600">{fmt(d.current)}</p></div>
                      </div>
                      <div className="mt-2 bg-gray-200 rounded-full h-2">
                        <div className="bg-orange-400 h-2 rounded-full" style={{ width: `${d.pct}%` }} />
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{d.pct}% depreciated over {detail.asset.useful_life_years} years</p>
                    </div>
                  ) : null;
                })()}

                {detail.maintenance.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Maintenance History</h3>
                    <div className="space-y-2">
                      {detail.maintenance.map(m => (
                        <div key={m.id} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
                          <div className="flex-1">
                            <p className="text-sm font-medium capitalize">{m.maintenance_type} — {m.description || '—'}</p>
                            <p className="text-xs text-gray-400">By {m.reported_by_name || '—'} · {new Date(m.created_at).toLocaleDateString()}</p>
                          </div>
                          {m.cost && <span className="text-sm font-medium">{fmt(m.cost)}</span>}
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${MAINT_COLORS[m.status]}`}>{m.status}</span>
                          {isAdmin && m.status === 'pending' && (
                            <button onClick={() => handleMaintStatus(m.id, 'completed')} className="text-green-600 text-xs hover:underline">Done</button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'maintenance' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Asset</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Reported By</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {pending.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-gray-400">No pending maintenance requests.</td></tr>
              ) : pending.map(m => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium">{m.asset_name}</p>
                    <p className="text-xs text-gray-400">{m.asset_code} · {m.location || '—'}</p>
                  </td>
                  <td className="px-4 py-3 capitalize">{m.maintenance_type}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{m.description || '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{m.reported_by_name || '—'}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${MAINT_COLORS[m.status]}`}>{m.status}</span></td>
                  <td className="px-4 py-3">
                    {m.status === 'pending' && (
                      <div className="flex gap-2">
                        <button onClick={() => handleMaintStatus(m.id, 'in_progress')} className="text-blue-600 text-xs hover:underline">Start</button>
                        <button onClick={() => handleMaintStatus(m.id, 'completed')} className="text-green-600 text-xs hover:underline">Complete</button>
                      </div>
                    )}
                    {m.status === 'in_progress' && (
                      <button onClick={() => handleMaintStatus(m.id, 'completed')} className="text-green-600 text-xs hover:underline">Mark Done</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Asset Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-800">Register New Asset</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-gray-500 mb-1">Asset Name *</label>
                <input value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Category *</label>
                <select value={form.category || 'it_equipment'} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                  {CATEGORIES.map(c => <option key={c} value={c}>{CAT_LABELS[c]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Sub-Category</label>
                <input value={form.sub_category || ''} onChange={e => setForm(f => ({ ...f, sub_category: e.target.value }))} placeholder="e.g. Laptop, Chair" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Department</label>
                <input value={form.department || ''} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Location</label>
                <input value={form.location || ''} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="Room/Block" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Purchase Date</label>
                <input type="date" value={form.purchase_date || ''} onChange={e => setForm(f => ({ ...f, purchase_date: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Purchase Cost (₹)</label>
                <input type="number" min="0" value={form.purchase_cost || ''} onChange={e => setForm(f => ({ ...f, purchase_cost: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Useful Life (years)</label>
                <input type="number" min="1" value={form.useful_life_years || 5} onChange={e => setForm(f => ({ ...f, useful_life_years: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Warranty Expiry</label>
                <input type="date" value={form.warranty_expiry || ''} onChange={e => setForm(f => ({ ...f, warranty_expiry: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Vendor</label>
                <input value={form.vendor || ''} onChange={e => setForm(f => ({ ...f, vendor: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Serial Number</label>
                <input value={form.serial_number || ''} onChange={e => setForm(f => ({ ...f, serial_number: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Register Asset</button>
              <button type="button" onClick={() => setShowAdd(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Maintenance Modal */}
      {showMaint && selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleMaint} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Raise Maintenance Request</h2>
            <p className="text-sm text-gray-500">Asset: <strong>{selected.name}</strong> ({selected.asset_code})</p>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Type</label>
              <select value={form.maintenance_type || 'repair'} onChange={e => setForm(f => ({ ...f, maintenance_type: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                {['repair','service','calibration','inspection','replacement'].map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Description</label>
              <textarea value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Scheduled Date</label>
                <input type="date" value={form.scheduled_date || ''} onChange={e => setForm(f => ({ ...f, scheduled_date: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Est. Cost (₹)</label>
                <input type="number" min="0" value={form.cost || ''} onChange={e => setForm(f => ({ ...f, cost: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-yellow-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-yellow-700">Submit Request</button>
              <button type="button" onClick={() => setShowMaint(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
