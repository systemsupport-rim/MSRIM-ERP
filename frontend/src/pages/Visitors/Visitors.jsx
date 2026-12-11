import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { UserCheck, UserX, Plus, Clock, LogOut, Search, Pencil, Trash2, X } from 'lucide-react';

const STATUS_COLORS = { checked_in:'bg-green-100 text-green-700', checked_out:'bg-gray-100 text-gray-600', expected:'bg-blue-100 text-blue-700', cancelled:'bg-red-100 text-red-700' };
const ID_TYPES = ['aadhaar','pan','passport','voter_id','driving_license','other'];
const PURPOSES = ['Meeting','Interview','Delivery','Vendor Visit','Official Work','Personal','Maintenance','Inspection','Other'];

export default function Visitors() {
  const { user } = useAuth();
  const [tab, setTab] = useState('today');
  const [today, setToday] = useState([]);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState(null);
  const [hosts, setHosts] = useState([]);
  const [showCheckin, setShowCheckin] = useState(false);
  const [showPreReg, setShowPreReg] = useState(false);
  const [form, setForm] = useState({});
  const [hostSearch, setHostSearch] = useState('');
  const [histFilter, setHistFilter] = useState({ date: '', q: '', status: '' });
  const [badge, setBadge] = useState(null);
  const [editVisitor, setEditVisitor] = useState(null);

  const isAdmin = ['admin', 'registrar'].includes(user.role);

  useEffect(() => { loadAll(); }, []);
  useEffect(() => { if (tab === 'history') loadHistory(); }, [tab, histFilter]);
  useEffect(() => { if (hostSearch.length > 1) searchHosts(); }, [hostSearch]);

  async function loadAll() {
    try {
      const [t, s] = await Promise.all([api.get('/visitors/today'), api.get('/visitors/stats')]);
      setToday(t.data);
      setStats(s.data);
    } catch { /* silent */ }
  }

  async function loadHistory() {
    try {
      const params = new URLSearchParams();
      if (histFilter.date) params.set('date', histFilter.date);
      if (histFilter.q) params.set('q', histFilter.q);
      if (histFilter.status) params.set('status', histFilter.status);
      const r = await api.get(`/visitors?${params}`);
      setHistory(r.data);
    } catch { /* silent */ }
  }

  async function searchHosts() {
    try {
      const r = await api.get(`/visitors/hosts?q=${hostSearch}`);
      setHosts(r.data);
    } catch { /* silent */ }
  }

  async function handleCheckin(e) {
    e.preventDefault();
    try {
      const r = await api.post('/visitors/checkin', form);
      setBadge(r.data.badge_number);
      toast.success(r.data.message);
      setShowCheckin(false);
      setForm({});
      setHostSearch('');
      setHosts([]);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCheckout(id) {
    try {
      await api.put(`/visitors/${id}/checkout`);
      toast.success('Visitor checked out.');
      loadAll();
      if (tab === 'history') loadHistory();
    } catch { toast.error('Failed'); }
  }

  async function handleArrive(id) {
    try {
      const r = await api.put(`/visitors/${id}/arrive`);
      toast.success(`Checked in. Badge: ${r.data.badge_number}`);
      loadAll();
    } catch { toast.error('Failed'); }
  }

  async function handlePreReg(e) {
    e.preventDefault();
    try {
      await api.post('/visitors/pre-register', form);
      toast.success('Visitor pre-registered.');
      setShowPreReg(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDeleteVisitor(id, name) {
    if (!confirm(`Delete visitor record for "${name}"?`)) return;
    try {
      await api.delete(`/visitors/${id}`);
      toast.success('Visitor record deleted.');
      loadAll();
      if (tab === 'history') loadHistory();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const CheckinForm = ({ onClose, onSubmit, title }) => (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <form onSubmit={onSubmit} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-bold text-gray-800">{title}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-xs text-gray-500 mb-1">Visitor Name *</label>
            <input value={form.visitor_name || ''} onChange={e => setForm(f => ({ ...f, visitor_name: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Mobile *</label>
            <input type="tel" value={form.mobile || ''} onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Organization</label>
            <input value={form.organization || ''} onChange={e => setForm(f => ({ ...f, organization: e.target.value }))} placeholder="Company / Institute" className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="col-span-2">
            <label className="block text-xs text-gray-500 mb-1">Purpose *</label>
            <select value={form.purpose || ''} onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="">Select Purpose</option>
              {PURPOSES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="col-span-2 relative">
            <label className="block text-xs text-gray-500 mb-1">Host (Whom to Meet)</label>
            <input value={hostSearch} onChange={e => setHostSearch(e.target.value)} placeholder="Search faculty/staff name…" className="w-full border rounded-lg px-3 py-2 text-sm" />
            {hosts.length > 0 && (
              <div className="absolute z-10 w-full bg-white border rounded-xl shadow-lg mt-1 max-h-40 overflow-y-auto">
                {hosts.map(h => (
                  <div key={h.id} onClick={() => { setForm(f => ({ ...f, host_id: h.id, host_name: h.name, host_department: h.department })); setHostSearch(h.name); setHosts([]); }}
                    className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-sm">
                    <span className="font-medium">{h.name}</span> <span className="text-gray-400 text-xs">({h.role} · {h.department || '—'})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Vehicle Number</label>
            <input value={form.vehicle_number || ''} onChange={e => setForm(f => ({ ...f, vehicle_number: e.target.value }))} placeholder="KA-01-AB-1234" className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">ID Type</label>
            <select value={form.id_type || ''} onChange={e => setForm(f => ({ ...f, id_type: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="">Select</option>
              {ID_TYPES.map(t => <option key={t} value={t} className="capitalize">{t.replace('_', ' ')}</option>)}
            </select>
          </div>
          {form.id_type && (
            <div>
              <label className="block text-xs text-gray-500 mb-1">ID Number</label>
              <input value={form.id_number || ''} onChange={e => setForm(f => ({ ...f, id_number: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
          )}
          {title.includes('Pre') && (
            <div>
              <label className="block text-xs text-gray-500 mb-1">Expected Date</label>
              <input type="date" value={form.expected_date || ''} onChange={e => setForm(f => ({ ...f, expected_date: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
          )}
          <div className="col-span-2">
            <label className="block text-xs text-gray-500 mb-1">Remarks</label>
            <input value={form.remarks || ''} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="flex gap-3">
          <button type="submit" className="flex-1 bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700">
            {title.includes('Pre') ? 'Pre-Register' : 'Check In & Issue Badge'}
          </button>
          <button type="button" onClick={onClose} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
        </div>
      </form>
    </div>
  );

  const VisitorRow = ({ v }) => (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3">
        <p className="font-medium text-gray-800">{v.visitor_name}</p>
        <p className="text-xs text-gray-400">{v.mobile} {v.organization ? `· ${v.organization}` : ''}</p>
      </td>
      <td className="px-4 py-3 text-gray-600">{v.purpose}</td>
      <td className="px-4 py-3 text-gray-600">{v.host_name_resolved || v.host_name || '—'}</td>
      <td className="px-4 py-3">
        {v.badge_number ? <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-mono text-xs">{v.badge_number}</span> : '—'}
      </td>
      <td className="px-4 py-3 text-xs text-gray-500">{v.check_in ? new Date(v.check_in).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
      <td className="px-4 py-3 text-xs text-gray-500">{v.check_out ? new Date(v.check_out).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[v.status]}`}>{v.status.replace('_', ' ')}</span></td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1 flex-wrap">
          {v.status === 'checked_in' && (
            <button onClick={() => handleCheckout(v.id)} className="text-red-500 hover:text-red-700 text-xs flex items-center gap-1"><LogOut size={12}/> Check Out</button>
          )}
          {v.status === 'expected' && (
            <button onClick={() => handleArrive(v.id)} className="text-green-600 hover:underline text-xs">Arrive</button>
          )}
          {isAdmin && (
            <>
              <button onClick={() => setEditVisitor(v)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit"><Pencil size={14}/></button>
              <button onClick={() => handleDeleteVisitor(v.id, v.visitor_name)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg" title="Delete"><Trash2 size={14}/></button>
            </>
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Visitor Management</h1>
          <p className="text-sm text-gray-500 mt-1">Walk-in register, digital badges, check-in/out log</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setShowPreReg(true); setForm({}); setHostSearch(''); setHosts([]); }} className="border border-blue-400 text-blue-600 px-3 py-2 rounded-lg text-sm hover:bg-blue-50 flex items-center gap-1"><Clock size={14}/> Pre-Register</button>
          <button onClick={() => { setShowCheckin(true); setForm({}); setHostSearch(''); setHosts([]); }} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 flex items-center gap-2"><Plus size={16}/> Check In</button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Today's Visitors", value: stats.todayIn, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Inside Right Now', value: stats.insideNow, color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Expected Today', value: stats.expected, color: 'text-orange-600', bg: 'bg-orange-50' },
            { label: 'Total Visits', value: stats.totalVisits, color: 'text-gray-600', bg: 'bg-gray-50' },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className={`${bg} rounded-xl p-4`}>
              <p className="text-xs text-gray-500">{label}</p>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {['today', 'history'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'today' ? "Today's Log" : 'History'}
          </button>
        ))}
      </div>

      {tab === 'today' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Visitor</th>
                <th className="px-4 py-3 text-left">Purpose</th>
                <th className="px-4 py-3 text-left">Host</th>
                <th className="px-4 py-3 text-left">Badge</th>
                <th className="px-4 py-3 text-left">In</th>
                <th className="px-4 py-3 text-left">Out</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {today.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-10 text-gray-400">No visitors today.</td></tr>
              ) : today.map(v => <VisitorRow key={v.id} v={v} />)}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <input type="date" value={histFilter.date} onChange={e => setHistFilter(f => ({ ...f, date: e.target.value }))} className="border rounded-lg px-3 py-2 text-sm" />
            <input value={histFilter.q} onChange={e => setHistFilter(f => ({ ...f, q: e.target.value }))} placeholder="Search name, mobile, badge…" className="border rounded-lg px-3 py-2 text-sm flex-1 max-w-xs" />
            <select value={histFilter.status} onChange={e => setHistFilter(f => ({ ...f, status: e.target.value }))} className="border rounded-lg px-3 py-2 text-sm">
              <option value="">All Statuses</option>
              {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s} className="capitalize">{s.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Visitor</th>
                  <th className="px-4 py-3 text-left">Purpose</th>
                  <th className="px-4 py-3 text-left">Host</th>
                  <th className="px-4 py-3 text-left">Badge</th>
                  <th className="px-4 py-3 text-left">In</th>
                  <th className="px-4 py-3 text-left">Out</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {history.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-8 text-gray-400">No records found.</td></tr>
                ) : history.map(v => <VisitorRow key={v.id} v={v} />)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Badge notification */}
      {badge && (
        <div className="fixed bottom-6 right-6 bg-green-600 text-white rounded-2xl p-5 shadow-2xl z-50 max-w-xs">
          <p className="font-bold text-lg mb-1">Visitor Checked In ✓</p>
          <p className="text-green-100 text-sm">Badge Number:</p>
          <p className="text-2xl font-mono font-bold tracking-wider mt-1">{badge}</p>
          <button onClick={() => setBadge(null)} className="mt-3 text-xs text-green-200 hover:text-white underline">Dismiss</button>
        </div>
      )}

      {showCheckin && <CheckinForm title="Check In Visitor" onClose={() => setShowCheckin(false)} onSubmit={handleCheckin} />}
      {showPreReg && <CheckinForm title="Pre-Register Expected Visitor" onClose={() => setShowPreReg(false)} onSubmit={handlePreReg} />}
      {editVisitor && <EditVisitorModal visitor={editVisitor} onClose={() => { setEditVisitor(null); loadAll(); if (tab === 'history') loadHistory(); }} />}
    </div>
  );
}

function EditVisitorModal({ visitor, onClose }) {
  const [form, setForm] = useState({
    visitor_name: visitor.visitor_name || '', mobile: visitor.mobile || '',
    organization: visitor.organization || '', purpose: visitor.purpose || '',
    host_name: visitor.host_name || '', host_department: visitor.host_department || '',
    remarks: visitor.remarks || ''
  });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault(); setLoading(true);
    try {
      await api.put(`/visitors/${visitor.id}`, form);
      toast.success('Visitor record updated.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Edit Visitor</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">Visitor Name *</label>
            <input required value={form.visitor_name} onChange={e => set('visitor_name', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Mobile *</label>
            <input required type="tel" value={form.mobile} onChange={e => set('mobile', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Organization</label>
            <input value={form.organization} onChange={e => set('organization', e.target.value)} className="input-field" />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">Purpose *</label>
            <select required value={form.purpose} onChange={e => set('purpose', e.target.value)} className="select-field">
              <option value="">Select Purpose</option>
              {PURPOSES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Host Name</label>
            <input value={form.host_name} onChange={e => set('host_name', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Host Department</label>
            <input value={form.host_department} onChange={e => set('host_department', e.target.value)} className="input-field" />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">Remarks</label>
            <input value={form.remarks} onChange={e => set('remarks', e.target.value)} className="input-field" />
          </div>
          <div className="col-span-2 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
