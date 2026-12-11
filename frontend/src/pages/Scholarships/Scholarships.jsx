import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { GraduationCap, Plus, X, Check, ChevronRight, Pencil } from 'lucide-react';

const TYPE_COLORS = {
  merit: 'px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700',
  need: 'px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700',
  sports: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  government: 'px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700',
  institutional: 'px-2 py-0.5 rounded-full text-xs font-medium bg-teal-100 text-teal-700',
};
const APP_STATUS_COLORS = {
  pending: 'px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700',
  approved: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  rejected: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
  disbursed: 'px-2 py-0.5 rounded-full text-xs font-medium bg-teal-100 text-teal-700',
};

export default function Scholarships() {
  const { user } = useAuth();
  const canManage = ['admin', 'registrar', 'hod'].includes(user.role);
  const isStudent = user.role === 'student';

  const defaultTab = isStudent ? 'available' : 'all-apps';
  const [tab, setTab] = useState(defaultTab);
  const [scholarships, setScholarships] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [allApps, setAllApps] = useState([]);
  const [stats, setStats] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [appsScholarshipId, setAppsScholarshipId] = useState(null);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/scholarships'), api.get('/scholarships/stats')];
      if (isStudent) promises.push(api.get('/scholarships/my-applications'));
      const [sc, st, ...rest] = await Promise.all(promises);
      setScholarships(sc.data);
      setStats(st.data);
      if (isStudent) setMyApps(rest[0].data);
    } catch { /* silent */ }
  }

  async function loadAppsForScholarship(id) {
    try {
      const r = await api.get(`/scholarships/${id}/applications`);
      setAllApps(r.data);
      setAppsScholarshipId(id);
    } catch (e) { toast.error('Failed to load applications'); }
  }

  async function handleApply(id) {
    const reason = prompt('Why are you applying for this scholarship?');
    if (reason === null) return;
    try {
      await api.post(`/scholarships/${id}/apply`, { reason });
      toast.success('Application submitted!');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed to apply'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this scholarship?')) return;
    try {
      await api.delete(`/scholarships/${id}`);
      toast.success('Scholarship deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const tabs = [
    ...(isStudent || !canManage ? [['available', 'Available']] : []),
    ...(isStudent ? [['my-apps', 'My Applications']] : []),
    ...(canManage ? [['all-apps', 'Applications'], ['manage', 'Manage Scholarships']] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Scholarship Management</h1>
          <p className="text-gray-500 text-sm mt-1">Merit, need-based and government scholarships</p>
        </div>
        {canManage && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" /> Add Scholarship
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Scholarships</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Applications</p><p className="text-3xl font-bold text-blue-600">{stats.applications}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Approved</p><p className="text-3xl font-bold text-green-600">{stats.approved}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Disbursed</p><p className="text-3xl font-bold text-msrim-orange">₹{Number(stats.totalDisbursed).toLocaleString()}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {(tab === 'available' || (!isStudent && tab !== 'all-apps' && tab !== 'manage' && tab !== 'my-apps')) && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scholarships.filter(s => isStudent ? s.status === 'active' : true).map(s => (
            <div key={s.id} className="card flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-base leading-tight">{s.name}</h3>
                <span className={TYPE_COLORS[s.type] || TYPE_COLORS.merit}>{s.type}</span>
              </div>
              <p className="text-2xl font-bold text-msrim-blue">₹{Number(s.amount).toLocaleString()}</p>
              {s.eligibility && <p className="text-sm text-gray-500 line-clamp-2">{s.eligibility}</p>}
              <div className="text-xs text-gray-400 space-y-0.5">
                {s.deadline && <p>Deadline: {s.deadline}</p>}
                {s.total_seats > 0 && <p>Seats: {s.total_seats}</p>}
                {s.applicant_count > 0 && <p>{s.applicant_count} applied</p>}
              </div>
              <div className="flex gap-2 mt-auto pt-2 border-t border-gray-100">
                {isStudent && s.status === 'active' && (
                  <button onClick={() => handleApply(s.id)} className="btn-primary py-1 px-3 text-sm flex-1">
                    <Check className="w-3.5 h-3.5" /> Apply
                  </button>
                )}
                {canManage && (
                  <button onClick={() => { loadAppsForScholarship(s.id); setTab('all-apps'); }} className="btn-secondary py-1 px-3 text-sm flex-1">
                    <ChevronRight className="w-3.5 h-3.5" /> View Apps
                  </button>
                )}
              </div>
            </div>
          ))}
          {scholarships.length === 0 && (
            <div className="col-span-3 card text-center py-16 text-gray-400">
              <GraduationCap className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No scholarships available.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'my-apps' && (
        <div className="card overflow-auto">
          {myApps.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <GraduationCap className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>You have not applied for any scholarships.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Scholarship</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Amount</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Remarks</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {myApps.map(a => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-sm">{a.scholarship_name}</td>
                    <td className="px-4 py-3"><span className={TYPE_COLORS[a.type]}>{a.type}</span></td>
                    <td className="px-4 py-3 text-sm font-semibold">₹{Number(a.amount).toLocaleString()}</td>
                    <td className="px-4 py-3"><span className={APP_STATUS_COLORS[a.status]}>{a.status}</span></td>
                    <td className="px-4 py-3 text-sm text-gray-500">{a.remarks || '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(a.applied_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'all-apps' && canManage && (
        <div className="space-y-4">
          {!appsScholarshipId && (
            <p className="text-gray-500 text-sm">Select a scholarship from the Available tab to view its applications, or browse below.</p>
          )}
          <div className="card overflow-auto">
            <div className="flex items-center gap-3 p-4 border-b">
              <span className="text-sm font-medium text-gray-600">Filter by scholarship:</span>
              <select className="input py-1 text-sm w-auto"
                value={appsScholarshipId || ''}
                onChange={e => e.target.value ? loadAppsForScholarship(e.target.value) : setAllApps([])}>
                <option value="">— Select —</option>
                {scholarships.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            {allApps.length === 0 ? (
              <div className="text-center py-12 text-gray-400">Select a scholarship to view its applications.</div>
            ) : (
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Reason</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Applied</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {allApps.map(a => (
                    <tr key={a.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-sm">{a.student_name}</p>
                        <p className="text-xs text-gray-400">{a.student_email}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">{a.reason || '—'}</td>
                      <td className="px-4 py-3"><span className={APP_STATUS_COLORS[a.status]}>{a.status}</span></td>
                      <td className="px-4 py-3 text-sm text-gray-500">{new Date(a.applied_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => setReviewModal(a)} className="text-xs text-msrim-blue font-medium hover:underline">Review</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'manage' && canManage && (
        <div className="card overflow-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Name</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Amount</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Deadline</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Applicants</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {scholarships.map(s => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-sm">{s.name}</td>
                  <td className="px-4 py-3"><span className={TYPE_COLORS[s.type]}>{s.type}</span></td>
                  <td className="px-4 py-3 text-sm font-semibold">₹{Number(s.amount).toLocaleString()}</td>
                  <td className="px-4 py-3 text-sm text-gray-500">{s.deadline || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={s.status === 'active' ? 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700' : 'px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600'}>{s.status}</span>
                  </td>
                  <td className="px-4 py-3 text-sm">{s.applicant_count || 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditItem(s)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(s.id)} className="text-xs text-red-600 font-medium hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && <AddScholarshipModal onClose={() => { setShowAdd(false); loadAll(); }} />}
      {editItem && <EditScholarshipModal scholarship={editItem} onClose={() => { setEditItem(null); loadAll(); }} />}
      {reviewModal && <ReviewModal app={reviewModal} onClose={() => { setReviewModal(null); appsScholarshipId && loadAppsForScholarship(appsScholarshipId); }} />}
    </div>
  );
}

function EditScholarshipModal({ scholarship, onClose }) {
  const [form, setForm] = useState({
    name: scholarship.name || '',
    type: scholarship.type || 'merit',
    amount: scholarship.amount || '',
    eligibility: scholarship.eligibility || '',
    deadline: scholarship.deadline || '',
    description: scholarship.description || '',
    status: scholarship.status || 'active',
  });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/scholarships/${scholarship.id}`, { ...form, amount: parseFloat(form.amount) });
      toast.success('Scholarship updated!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to update'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Edit Scholarship</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Scholarship Name *</label>
            <input required value={form.name} onChange={e => set('name', e.target.value)} className="input w-full" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Type *</label>
              <select required value={form.type} onChange={e => set('type', e.target.value)} className="input w-full">
                {['merit', 'need', 'sports', 'government', 'institutional'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Amount (₹) *</label>
              <input required type="number" min="0" value={form.amount} onChange={e => set('amount', e.target.value)} className="input w-full" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Eligibility Criteria</label>
            <textarea value={form.eligibility} onChange={e => set('eligibility', e.target.value)} className="input w-full" rows={2} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Deadline</label>
            <input type="date" value={form.deadline} onChange={e => set('deadline', e.target.value)} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} className="input w-full" rows={2} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select value={form.status} onChange={e => set('status', e.target.value)} className="input w-full">
              {['active', 'closed', 'draft'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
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

function AddScholarshipModal({ onClose }) {
  const [form, setForm] = useState({ name: '', type: 'merit', amount: '', eligibility: '', deadline: '', total_seats: '', status: 'active' });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/scholarships', { ...form, amount: parseFloat(form.amount), total_seats: parseInt(form.total_seats) || 0 });
      toast.success('Scholarship created!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Add Scholarship</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Scholarship Name *</label>
            <input required value={form.name} onChange={e => set('name', e.target.value)} className="input w-full" placeholder="e.g. Merit Excellence Award" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Type *</label>
              <select required value={form.type} onChange={e => set('type', e.target.value)} className="input w-full">
                {['merit','need','sports','government','institutional'].map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Amount (₹) *</label>
              <input required type="number" min="0" value={form.amount} onChange={e => set('amount', e.target.value)} className="input w-full" placeholder="10000" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Eligibility Criteria</label>
            <textarea value={form.eligibility} onChange={e => set('eligibility', e.target.value)} className="input w-full" rows={2} placeholder="e.g. CGPA >= 8.0, First year students" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Deadline</label>
              <input type="date" value={form.deadline} onChange={e => set('deadline', e.target.value)} className="input w-full" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Total Seats</label>
              <input type="number" min="0" value={form.total_seats} onChange={e => set('total_seats', e.target.value)} className="input w-full" placeholder="0 = unlimited" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select value={form.status} onChange={e => set('status', e.target.value)} className="input w-full">
              {['active','closed','draft'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Creating…' : 'Create Scholarship'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReviewModal({ app, onClose }) {
  const [form, setForm] = useState({ status: app.status, remarks: app.remarks || '' });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/scholarships/applications/${app.id}/review`, form);
      toast.success('Application reviewed.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Review Application</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
            <p className="font-medium">{app.student_name}</p>
            <p className="text-gray-500">{app.reason || 'No reason provided.'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Decision *</label>
            <select required value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="input w-full">
              {['pending','approved','rejected','disbursed'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Remarks</label>
            <textarea value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} className="input w-full" rows={3} placeholder="Optional feedback for the student" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Save Review'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
