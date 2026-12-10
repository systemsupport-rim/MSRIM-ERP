import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { BarChart2, Plus, Trash2, Users, Settings } from 'lucide-react';

const TYPES = ['theory', 'lab', 'tutorial', 'project', 'other'];
const CURRENT_AY = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

export default function FacultyWorkload() {
  const { user } = useAuth();
  const [tab, setTab] = useState('summary');
  const [summary, setSummary] = useState([]);
  const [myWorkload, setMyWorkload] = useState({ items: [], total: 0 });
  const [config, setConfig] = useState([]);
  const [ay, setAy] = useState(CURRENT_AY);
  const [sem, setSem] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({});
  const [faculty, setFaculty] = useState([]);

  const isAdmin = ['admin', 'hod', 'registrar'].includes(user.role);
  const isFaculty = ['faculty', 'hod'].includes(user.role);

  useEffect(() => { loadAll(); }, [ay, sem]);
  useEffect(() => { if (isAdmin) loadFaculty(); }, []);

  async function loadAll() {
    try {
      const promises = [];
      if (isAdmin) promises.push(api.get(`/faculty-workload/summary?academic_year=${ay}&semester=${sem}`));
      else promises.push(Promise.resolve({ data: [] }));
      if (isFaculty || !isAdmin) promises.push(api.get(`/faculty-workload/my?academic_year=${ay}&semester=${sem}`));
      else promises.push(Promise.resolve({ data: { items: [], total: 0 } }));
      if (isAdmin) promises.push(api.get('/faculty-workload/config'));
      else promises.push(Promise.resolve({ data: [] }));
      const [s, m, c] = await Promise.all(promises);
      setSummary(s.data);
      setMyWorkload(m.data);
      setConfig(c.data);
    } catch { /* silent */ }
  }

  async function loadFaculty() {
    try {
      const r = await api.get('/faculty?limit=200');
      setFaculty(Array.isArray(r.data) ? r.data : (r.data.faculty || []));
    } catch { /* silent */ }
  }

  async function handleAdd(e) {
    e.preventDefault();
    try {
      await api.post('/faculty-workload', { ...form, academic_year: ay, semester: sem });
      toast.success('Workload entry added.');
      setShowAdd(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this workload entry?')) return;
    try {
      await api.delete(`/faculty-workload/${id}`);
      toast.success('Deleted.');
      loadAll();
    } catch { toast.error('Failed'); }
  }

  async function handleConfigUpdate(id, val) {
    try {
      await api.put(`/faculty-workload/config/${id}`, { max_hours_per_week: val });
      toast.success('Config updated.');
      loadAll();
    } catch { toast.error('Failed'); }
  }

  const pct = (total, max) => Math.min(100, Math.round((total / (max || 16)) * 100));
  const color = p => p >= 100 ? 'bg-red-500' : p >= 80 ? 'bg-orange-400' : 'bg-green-500';

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Faculty Workload</h1>
          <p className="text-sm text-gray-500 mt-1">Teaching load management per faculty</p>
        </div>
        <div className="flex gap-2 items-center">
          <input value={ay} onChange={e => setAy(e.target.value)} placeholder="2026-2027" className="border rounded-lg px-3 py-1.5 text-sm w-32" />
          <select value={sem} onChange={e => setSem(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm">
            {[1, 2, 3, 4].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
          {isAdmin && (
            <button onClick={() => { setForm({}); setShowAdd(true); }} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
              <Plus size={16} /> Assign
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        {(isAdmin ? ['summary', 'my', 'config'] : ['my']).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'summary' ? 'All Faculty' : t === 'my' ? 'My Workload' : 'Config'}
          </button>
        ))}
      </div>

      {/* Summary tab */}
      {tab === 'summary' && isAdmin && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Faculty</th>
                <th className="px-4 py-3 text-left">Assignments</th>
                <th className="px-4 py-3 text-left">Total Hrs/Week</th>
                <th className="px-4 py-3 text-left w-48">Load</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {summary.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-8 text-gray-400">No workload data for this period.</td></tr>
              ) : summary.map(f => {
                const max = f.max_hours_per_week || 16;
                const p = pct(f.total_hours, max);
                return (
                  <tr key={f.faculty_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium">{f.faculty_name}</p>
                      <p className="text-xs text-gray-400">{f.email}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{f.assignments}</td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${f.total_hours > max ? 'text-red-600' : 'text-green-600'}`}>{f.total_hours}h</span>
                      <span className="text-gray-400"> / {max}h</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-gray-200 rounded-full h-2">
                          <div className={`${color(p)} h-2 rounded-full`} style={{ width: `${p}%` }} />
                        </div>
                        <span className="text-xs text-gray-500 w-8">{p}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* My workload */}
      {tab === 'my' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm border p-4 flex items-center gap-4">
            <BarChart2 size={32} className="text-blue-500" />
            <div>
              <p className="text-2xl font-bold text-gray-800">{myWorkload.total}h<span className="text-base font-normal text-gray-500">/week</span></p>
              <p className="text-sm text-gray-500">Total Teaching Load – {ay}, Sem {sem}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Course</th>
                  <th className="px-4 py-3 text-left">Batch</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Hrs/Week</th>
                  {isAdmin && <th className="px-4 py-3 text-left">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {myWorkload.items?.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-gray-400">No workload entries for this period.</td></tr>
                ) : myWorkload.items?.map(item => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{item.course_name}</td>
                    <td className="px-4 py-3 text-gray-600">{item.batch || '—'}</td>
                    <td className="px-4 py-3"><span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs capitalize">{item.workload_type}</span></td>
                    <td className="px-4 py-3 font-bold text-gray-800">{item.hours_per_week}h</td>
                    {isAdmin && <td className="px-4 py-3"><button onClick={() => handleDelete(item.id)} className="text-red-400 hover:text-red-600"><Trash2 size={16} /></button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Config tab */}
      {tab === 'config' && isAdmin && (
        <div className="bg-white rounded-xl shadow-sm border p-6 max-w-md space-y-3">
          <h3 className="font-semibold text-gray-800 flex items-center gap-2"><Settings size={16} /> Max Hours per Week by Designation</h3>
          {config.map(c => (
            <div key={c.id} className="flex items-center gap-3">
              <span className="flex-1 text-sm text-gray-700">{c.designation}</span>
              <input type="number" min="1" max="40" defaultValue={c.max_hours_per_week}
                onBlur={e => handleConfigUpdate(c.id, e.target.value)}
                className="w-20 border rounded-lg px-2 py-1 text-sm text-center" />
              <span className="text-xs text-gray-400">hrs/wk</span>
            </div>
          ))}
        </div>
      )}

      {/* Add workload modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Assign Workload</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Faculty *</label>
              <select value={form.faculty_id || ''} onChange={e => setForm(f => ({ ...f, faculty_id: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                <option value="">Select Faculty</option>
                {faculty.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Course Name *</label>
              <input value={form.course_name || ''} onChange={e => setForm(f => ({ ...f, course_name: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Batch</label>
                <input value={form.batch || ''} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} placeholder="e.g. MBA-2025" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Hours/Week</label>
                <input type="number" step="0.5" min="0" value={form.hours_per_week || ''} onChange={e => setForm(f => ({ ...f, hours_per_week: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Type</label>
              <select value={form.workload_type || 'theory'} onChange={e => setForm(f => ({ ...f, workload_type: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                {TYPES.map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Add</button>
              <button type="button" onClick={() => setShowAdd(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
