import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { CalendarDays, Plus, Sun, Trash2, Filter } from 'lucide-react';

const EVENT_TYPES = ['holiday', 'exam', 'enrollment', 'activity', 'general', 'deadline'];
const TYPE_COLORS = {
  holiday: 'bg-red-100 text-red-700 border-red-200',
  exam: 'bg-purple-100 text-purple-700 border-purple-200',
  enrollment: 'bg-blue-100 text-blue-700 border-blue-200',
  activity: 'bg-green-100 text-green-700 border-green-200',
  general: 'bg-gray-100 text-gray-700 border-gray-200',
  deadline: 'bg-orange-100 text-orange-700 border-orange-200',
};
const CURRENT_AY = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

export default function AcademicPlanner() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState(null);
  const [ay, setAy] = useState(CURRENT_AY);
  const [sem, setSem] = useState('');
  const [filterType, setFilterType] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ academic_year: CURRENT_AY, semester: 1, event_type: 'general', is_holiday: false });

  const isAdmin = ['admin', 'registrar', 'hod'].includes(user.role);

  useEffect(() => { loadAll(); }, [ay, sem, filterType]);

  async function loadAll() {
    try {
      const params = new URLSearchParams();
      if (ay) params.set('academic_year', ay);
      if (sem) params.set('semester', sem);
      if (filterType) params.set('event_type', filterType);
      const [e, s] = await Promise.all([
        api.get(`/academic-planner?${params}`),
        api.get('/academic-planner/stats'),
      ]);
      setEvents(e.data);
      setStats(s.data);
    } catch { /* silent */ }
  }

  async function handleAdd(e) {
    e.preventDefault();
    try {
      await api.post('/academic-planner', form);
      toast.success('Event added to academic plan.');
      setShowAdd(false);
      setForm({ academic_year: CURRENT_AY, semester: 1, event_type: 'general', is_holiday: false });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this event?')) return;
    try {
      await api.delete(`/academic-planner/${id}`);
      toast.success('Deleted.');
      loadAll();
    } catch { toast.error('Failed'); }
  }

  // Group events by month
  const grouped = events.reduce((g, e) => {
    const month = e.start_date.substring(0, 7);
    if (!g[month]) g[month] = [];
    g[month].push(e);
    return g;
  }, {});

  const fmtMonth = m => new Date(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Academic Calendar Planner</h1>
          <p className="text-sm text-gray-500 mt-1">Holidays, exams, enrollment dates, activities & deadlines</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            <Plus size={16} /> Add Event
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 rounded-xl p-4"><p className="text-xs text-gray-500">Total Events</p><p className="text-2xl font-bold text-blue-600">{stats.total}</p></div>
          <div className="bg-red-50 rounded-xl p-4"><p className="text-xs text-gray-500">Holidays</p><p className="text-2xl font-bold text-red-600">{stats.holidays}</p></div>
          <div className="bg-green-50 rounded-xl p-4"><p className="text-xs text-gray-500">Upcoming</p><p className="text-2xl font-bold text-green-600">{stats.upcoming}</p></div>
          <div className="bg-purple-50 rounded-xl p-4">
            <p className="text-xs text-gray-500">Academic Years</p>
            <div className="flex flex-wrap gap-1 mt-1">{stats.years?.slice(0, 3).map(y => <span key={y} className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">{y}</span>)}</div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex gap-2 items-center">
          <input value={ay} onChange={e => setAy(e.target.value)} placeholder="2026-2027" className="border rounded-lg px-3 py-1.5 text-sm w-32" />
          <select value={sem} onChange={e => setSem(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm">
            <option value="">All Sems</option>
            {[1, 2, 3, 4].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
        </div>
        <div className="flex gap-1 flex-wrap">
          <button onClick={() => setFilterType('')} className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${!filterType ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-400'}`}>All</button>
          {EVENT_TYPES.map(t => (
            <button key={t} onClick={() => setFilterType(filterType === t ? '' : t)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border capitalize transition-colors ${filterType === t ? 'bg-blue-600 text-white border-blue-600' : `border-gray-200 ${TYPE_COLORS[t]}`}`}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar */}
      {Object.keys(grouped).length === 0 ? (
        <div className="bg-white rounded-xl border p-12 text-center text-gray-300">
          <CalendarDays size={48} className="mx-auto mb-3 opacity-40" />
          <p className="text-gray-400">No events found for this period.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).sort().map(([month, evts]) => (
            <div key={month}>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">{fmtMonth(month)}</h3>
              <div className="space-y-2">
                {evts.map(ev => (
                  <div key={ev.id} className={`flex items-center gap-4 p-4 rounded-xl border ${ev.is_holiday ? 'bg-red-50 border-red-100' : 'bg-white'}`}>
                    <div className="flex-shrink-0 w-12 text-center">
                      <p className="text-2xl font-bold text-gray-800">{new Date(ev.start_date).getDate()}</p>
                      <p className="text-xs text-gray-400">{new Date(ev.start_date).toLocaleDateString('en-IN', { weekday: 'short' })}</p>
                    </div>
                    <div className="w-1 self-stretch rounded-full" style={{ background: ev.is_holiday ? '#ef4444' : '#3b82f6' }} />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-800">{ev.event_name}</p>
                        {ev.is_holiday && <Sun size={14} className="text-yellow-500" />}
                      </div>
                      {ev.description && <p className="text-xs text-gray-500 mt-0.5">{ev.description}</p>}
                      {ev.end_date && ev.end_date !== ev.start_date && (
                        <p className="text-xs text-gray-400">Until {new Date(ev.end_date).toLocaleDateString('en-IN')}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${TYPE_COLORS[ev.event_type]}`}>{ev.event_type}</span>
                      <span className="text-xs text-gray-400">Sem {ev.semester}</span>
                      {isAdmin && (
                        <button onClick={() => handleDelete(ev.id)} className="text-gray-300 hover:text-red-500 transition-colors p-1"><Trash2 size={14} /></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Event Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Add Academic Plan Event</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Event Name *</label>
              <input value={form.event_name || ''} onChange={e => setForm(f => ({ ...f, event_name: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Academic Year *</label>
                <input value={form.academic_year} onChange={e => setForm(f => ({ ...f, academic_year: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Semester</label>
                <select value={form.semester} onChange={e => setForm(f => ({ ...f, semester: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                  {[1, 2, 3, 4].map(s => <option key={s} value={s}>Sem {s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Start Date *</label>
                <input type="date" value={form.start_date || ''} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">End Date</label>
                <input type="date" value={form.end_date || ''} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Event Type</label>
              <select value={form.event_type} onChange={e => setForm(f => ({ ...f, event_type: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                {EVENT_TYPES.map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Description</label>
              <input value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_holiday} onChange={e => setForm(f => ({ ...f, is_holiday: e.target.checked }))} className="rounded" />
              <span className="text-sm text-gray-700">Mark as Holiday</span>
            </label>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Add Event</button>
              <button type="button" onClick={() => setShowAdd(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
