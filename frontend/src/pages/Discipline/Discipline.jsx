import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { ShieldCheck, AlertTriangle, IndianRupee, X, Plus } from 'lucide-react';

const INCIDENT_TYPES = ['warning', 'show_cause', 'fine', 'suspension', 'expulsion', 'counselling', 'other'];

const TYPE_COLORS = {
  warning:    'bg-yellow-100 text-yellow-700',
  show_cause: 'bg-orange-100 text-orange-700',
  fine:       'bg-red-100 text-red-700',
  suspension: 'bg-red-100 text-red-700',
  expulsion:  'bg-red-100 text-red-700',
  counselling:'bg-blue-100 text-blue-700',
  other:      'bg-gray-100 text-gray-600',
};

const STATUS_COLORS = {
  open:     'bg-yellow-100 text-yellow-700',
  resolved: 'bg-green-100 text-green-700',
  appealed: 'bg-blue-100 text-blue-700',
};

function TypeBadge({ type }) {
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${TYPE_COLORS[type] || TYPE_COLORS.other}`}>{type.replace('_', ' ')}</span>;
}

function StatusBadge({ status }) {
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[status] || STATUS_COLORS.open}`}>{status}</span>;
}

export default function Discipline() {
  const { user } = useAuth();
  const isStudent  = user.role === 'student';
  const canManage  = ['admin', 'hod', 'registrar', 'faculty'].includes(user.role);
  const canReport  = ['admin', 'hod', 'registrar', 'faculty'].includes(user.role);
  const isAdmin    = ['admin', 'hod', 'registrar'].includes(user.role);

  const defaultTab = isStudent ? 'my' : 'all';
  const [tab, setTab]           = useState(defaultTab);
  const [records, setRecords]   = useState([]);
  const [stats, setStats]       = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [students, setStudents] = useState([]);

  const tabs = [
    ...(canManage  ? [['all', 'All Records']]  : []),
    ...(canReport  ? [['add', 'Add Record']]   : []),
    ...(isStudent  ? [['my', 'My Record']]     : []),
  ];

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const [r] = await Promise.all([api.get('/discipline')]);
      setRecords(r.data);
      if (canManage) {
        const s = await api.get('/discipline/stats');
        setStats(s.data);
      }
      if (canReport) {
        const st = await api.get('/students');
        setStudents(st.data || []);
      }
    } catch { /* silent */ }
  }

  async function handleResolve(id) {
    if (!confirm('Mark this record as resolved?')) return;
    try {
      await api.put(`/discipline/${id}/resolve`);
      toast.success('Record resolved.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleFinePaid(id) {
    if (!confirm('Mark fine as paid?')) return;
    try {
      await api.put(`/discipline/${id}/fine-paid`);
      toast.success('Fine marked as paid.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this discipline record?')) return;
    try {
      await api.delete(`/discipline/${id}`);
      toast.success('Record deleted.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myRecords = isStudent ? records : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Discipline Management</h1>
        <p className="text-gray-500 text-sm mt-1">Track and manage student disciplinary incidents</p>
      </div>

      {/* Stats */}
      {stats && canManage && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Records</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Open Cases</p><p className="text-3xl font-bold text-yellow-600">{stats.open}</p></div>
          <div className="card">
            <p className="text-gray-500 text-sm flex items-center gap-1"><IndianRupee className="w-3.5 h-3.5" />Fines Pending</p>
            <p className="text-3xl font-bold text-red-600">₹{(stats.fines_pending || 0).toLocaleString()}</p>
          </div>
          <div className="card"><p className="text-gray-500 text-sm">Resolved</p><p className="text-3xl font-bold text-green-600">{stats.resolved}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {/* All Records Tab */}
      {tab === 'all' && canManage && (
        <div className="card overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg">Discipline Records</h2>
            {canReport && <button onClick={() => setTab('add')} className="btn-primary flex items-center gap-2"><Plus className="w-4 h-4" />Add Record</button>}
          </div>
          {records.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <ShieldCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No discipline records found.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Description</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Fine</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Reported By</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{r.student_name || '—'}<div className="text-xs text-gray-400">{r.usn}</div></td>
                    <td className="px-4 py-3"><TypeBadge type={r.incident_type} /></td>
                    <td className="px-4 py-3 text-gray-500">{r.incident_date}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="truncate text-gray-700">{r.description}</p>
                      {r.action_taken && <p className="text-xs text-gray-400 truncate">Action: {r.action_taken}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {r.fine_amount > 0 ? (
                        <div>
                          <span className="font-medium">₹{r.fine_amount.toLocaleString()}</span>
                          {r.fine_paid ? (
                            <span className="ml-1 text-xs text-green-600">Paid</span>
                          ) : (
                            <span className="ml-1 text-xs text-red-600">Due</span>
                          )}
                        </div>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{r.reporter_name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {isAdmin && r.status === 'open' && (
                          <button onClick={() => handleResolve(r.id)} className="text-xs text-green-700 font-medium hover:underline">Resolve</button>
                        )}
                        {r.fine_amount > 0 && !r.fine_paid && ['admin', 'accounts'].includes(user.role) && (
                          <button onClick={() => handleFinePaid(r.id)} className="text-xs text-blue-700 font-medium hover:underline">Mark Paid</button>
                        )}
                        {user.role === 'admin' && (
                          <button onClick={() => handleDelete(r.id)} className="text-xs text-red-600 font-medium hover:underline">Delete</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Add Record Tab */}
      {tab === 'add' && canReport && (
        <AddRecordForm
          students={students}
          onAdded={() => { loadData(); setTab('all'); }}
        />
      )}

      {/* My Record Tab */}
      {tab === 'my' && isStudent && (
        <div className="space-y-4">
          {myRecords.length === 0 ? (
            <div className="bg-green-50 border border-green-200 rounded-xl p-8 text-center">
              <ShieldCheck className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-green-800">No Records — Good Standing</h2>
              <p className="text-green-700 mt-2">You have no discipline records. Keep up the good behavior!</p>
            </div>
          ) : (
            <>
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-center gap-3">
                <AlertTriangle className="w-6 h-6 text-yellow-600 shrink-0" />
                <p className="text-yellow-800 font-medium">You have {myRecords.length} discipline record{myRecords.length > 1 ? 's' : ''} on file.</p>
              </div>
              <div className="space-y-3">
                {myRecords.map(r => (
                  <div key={r.id} className="card">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <TypeBadge type={r.incident_type} />
                          <span className="text-sm text-gray-500">{r.incident_date}</span>
                        </div>
                        <p className="text-gray-800">{r.description}</p>
                        {r.action_taken && <p className="text-sm text-gray-600 mt-1">Action: {r.action_taken}</p>}
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                    {r.fine_amount > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-sm text-gray-500">Fine Amount</span>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">₹{r.fine_amount.toLocaleString()}</span>
                          {r.fine_paid ? (
                            <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">Paid</span>
                          ) : (
                            <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-medium">Due</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AddRecordForm({ students, onAdded }) {
  const [form, setForm] = useState({
    student_id: '', incident_type: 'warning', incident_date: '',
    description: '', action_taken: '', fine_amount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const filteredStudents = search
    ? students.filter(s => s.name?.toLowerCase().includes(search.toLowerCase()) || s.usn?.toLowerCase().includes(search.toLowerCase()))
    : students.slice(0, 50);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/discipline', form);
      toast.success('Discipline record added.');
      setForm({ student_id: '', incident_type: 'warning', incident_date: '', description: '', action_taken: '', fine_amount: 0 });
      onAdded();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to add record'); }
    finally { setLoading(false); }
  }

  return (
    <div className="card max-w-2xl">
      <h2 className="font-semibold text-lg mb-4">Report Discipline Incident</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Search Student *</label>
          <input value={search} onChange={e => setSearch(e.target.value)} className="input w-full mb-2" placeholder="Search by name or USN…" />
          <select required value={form.student_id} onChange={e => set('student_id', e.target.value)} className="input w-full">
            <option value="">— Select Student —</option>
            {filteredStudents.map(s => <option key={s.id} value={s.id}>{s.name} ({s.usn || 'N/A'})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Incident Type *</label>
            <select required value={form.incident_type} onChange={e => set('incident_type', e.target.value)} className="input w-full">
              {INCIDENT_TYPES.map(t => <option key={t} value={t} className="capitalize">{t.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Incident Date *</label>
            <input required type="date" value={form.incident_date} onChange={e => set('incident_date', e.target.value)} className="input w-full" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Description *</label>
          <textarea required value={form.description} onChange={e => set('description', e.target.value)} className="input w-full" rows={3}
            placeholder="Describe the incident in detail." />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Action Taken</label>
          <textarea value={form.action_taken} onChange={e => set('action_taken', e.target.value)} className="input w-full" rows={2}
            placeholder="What action was taken or is recommended?" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Fine Amount (₹)</label>
          <input type="number" min="0" step="0.01" value={form.fine_amount} onChange={e => set('fine_amount', parseFloat(e.target.value) || 0)} className="input w-full" placeholder="0" />
        </div>
        <div className="flex justify-end gap-3">
          <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Report Incident'}</button>
        </div>
      </form>
    </div>
  );
}
