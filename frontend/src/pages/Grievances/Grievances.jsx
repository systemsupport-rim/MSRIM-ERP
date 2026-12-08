import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { AlertTriangle, Plus, X, MessageSquare } from 'lucide-react';

const CATEGORIES = ['academic', 'administrative', 'facility', 'faculty', 'harassment', 'other'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const STATUS_COLORS = {
  open: 'px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700',
  in_progress: 'px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700',
  resolved: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  closed: 'px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
};
const PRIORITY_COLORS = {
  low: 'px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
  medium: 'px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700',
  high: 'px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700',
  urgent: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
};

export default function Grievances() {
  const { user } = useAuth();
  const canManage = ['admin', 'hod', 'registrar'].includes(user.role);
  const isStudent = user.role === 'student';

  const [tab, setTab] = useState(isStudent ? 'submit' : 'all');
  const [grievances, setGrievances] = useState([]);
  const [stats, setStats] = useState(null);
  const [resolveModal, setResolveModal] = useState(null);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [g, s] = await Promise.all([api.get('/grievances'), api.get('/grievances/stats')]);
      setGrievances(g.data);
      setStats(s.data);
    } catch { /* silent */ }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this grievance?')) return;
    try {
      await api.delete(`/grievances/${id}`);
      toast.success('Grievance deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myGrievances = isStudent ? grievances : [];

  const tabs = [
    ...(isStudent ? [['submit', 'Submit Grievance'], ['my', 'My Grievances']] : []),
    ...(canManage ? [['all', 'All Grievances']] : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Grievance Tracking</h1>
        <p className="text-gray-500 text-sm mt-1">Submit, track and resolve student grievances</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Open / In Progress</p><p className="text-3xl font-bold text-yellow-600">{stats.open}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Resolved</p><p className="text-3xl font-bold text-green-600">{stats.resolved}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Urgent</p><p className="text-3xl font-bold text-red-600">{stats.urgent}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {tab === 'submit' && isStudent && (
        <SubmitForm onSubmitted={() => { loadAll(); setTab('my'); }} />
      )}

      {tab === 'my' && isStudent && (
        <div className="space-y-3">
          {myGrievances.length === 0 ? (
            <div className="card text-center py-16 text-gray-400">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No grievances submitted.</p>
              <button className="btn-primary mt-4" onClick={() => setTab('submit')}>Submit Your First Grievance</button>
            </div>
          ) : myGrievances.map(g => (
            <GrievanceCard key={g.id} g={g} canManage={false} />
          ))}
        </div>
      )}

      {tab === 'all' && canManage && (
        <div className="card overflow-auto">
          {grievances.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <AlertTriangle className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No grievances found.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Subject</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Priority</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Assigned To</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {grievances.map(g => (
                  <tr key={g.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">{g.student_name}</td>
                    <td className="px-4 py-3 text-sm max-w-xs">
                      <p className="font-medium truncate">{g.subject}</p>
                      {g.description && <p className="text-xs text-gray-400 truncate">{g.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-sm capitalize">{g.category}</td>
                    <td className="px-4 py-3"><span className={PRIORITY_COLORS[g.priority]}>{g.priority}</span></td>
                    <td className="px-4 py-3"><span className={STATUS_COLORS[g.status]}>{g.status.replace('_', ' ')}</span></td>
                    <td className="px-4 py-3 text-sm text-gray-500">{g.assigned_to_name || '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(g.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => setResolveModal(g)} className="text-xs text-msrim-blue font-medium hover:underline">Manage</button>
                        <button onClick={() => handleDelete(g.id)} className="text-xs text-red-600 font-medium hover:underline">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {resolveModal && (
        <ResolveModal g={resolveModal} onClose={() => { setResolveModal(null); loadAll(); }} />
      )}
    </div>
  );
}

function GrievanceCard({ g }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold truncate">{g.subject}</h3>
          <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{g.description}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className={STATUS_COLORS[g.status]}>{g.status.replace('_', ' ')}</span>
          <span className={PRIORITY_COLORS[g.priority]}>{g.priority}</span>
        </div>
      </div>
      <div className="flex gap-3 mt-3 pt-3 border-t border-gray-100 text-xs text-gray-400">
        <span className="capitalize">{g.category}</span>
        <span>{new Date(g.created_at).toLocaleDateString()}</span>
        {g.resolution && <span className="text-green-600 font-medium">Resolution: {g.resolution}</span>}
      </div>
    </div>
  );
}

function SubmitForm({ onSubmitted }) {
  const [form, setForm] = useState({ category: 'academic', subject: '', description: '', priority: 'medium' });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/grievances', form);
      toast.success('Grievance submitted successfully.');
      setForm({ category: 'academic', subject: '', description: '', priority: 'medium' });
      onSubmitted();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to submit'); }
    finally { setLoading(false); }
  }

  return (
    <div className="card max-w-2xl">
      <h2 className="font-semibold text-lg mb-4">Submit a Grievance</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Category *</label>
            <select required value={form.category} onChange={e => set('category', e.target.value)} className="input w-full">
              {CATEGORIES.map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Priority</label>
            <select value={form.priority} onChange={e => set('priority', e.target.value)} className="input w-full">
              {PRIORITIES.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Subject *</label>
          <input required value={form.subject} onChange={e => set('subject', e.target.value)} className="input w-full" placeholder="Brief description of your grievance" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Detailed Description *</label>
          <textarea required value={form.description} onChange={e => set('description', e.target.value)} className="input w-full" rows={5}
            placeholder="Provide full details of your grievance including dates, names, and any relevant information." />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Submitting…' : 'Submit Grievance'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ResolveModal({ g, onClose }) {
  const [form, setForm] = useState({ status: g.status, assigned_to: g.assigned_to || '', resolution: g.resolution || '', priority: g.priority });
  const [loading, setLoading] = useState(false);
  const [staff, setStaff] = useState([]);

  useEffect(() => {
    api.get('/grievances/assignable-staff').then(r => setStaff(r.data || [])).catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/grievances/${g.id}`, {
        status: form.status,
        priority: form.priority,
        assigned_to: form.assigned_to || null,
        resolution: form.resolution || null,
      });
      toast.success('Grievance updated.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Manage Grievance</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
            <p className="font-medium">{g.subject}</p>
            <p className="text-gray-500 text-xs capitalize">{g.category} · by {g.student_name}</p>
            <p className="text-gray-600 mt-1">{g.description}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Status *</label>
              <select required value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="input w-full">
                {['open','in_progress','resolved','closed'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Priority</label>
              <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} className="input w-full">
                {PRIORITIES.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Assign To</label>
            <select value={form.assigned_to} onChange={e => setForm(f => ({ ...f, assigned_to: e.target.value }))} className="input w-full">
              <option value="">— Unassigned —</option>
              {staff.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Resolution / Response</label>
            <textarea value={form.resolution} onChange={e => setForm(f => ({ ...f, resolution: e.target.value }))} className="input w-full" rows={4}
              placeholder="Describe the action taken or resolution provided to the student." />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
