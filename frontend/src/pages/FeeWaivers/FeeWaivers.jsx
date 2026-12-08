import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Tag, Plus, X, Check, FileText, Users, ChevronDown } from 'lucide-react';

const CONDITION_LABELS = {
  cgpa:     'CGPA Based',
  income:   'Income Based',
  category: 'Category (SC/ST/OBC)',
  sports:   'Sports Achievement',
  manual:   'Manual / Discretionary',
};

const STATUS_COLORS = {
  pending:  'px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-700',
  approved: 'px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700',
  rejected: 'px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700',
};

function WaiverCard({ w, onApply, applied }) {
  return (
    <div className="card border hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <h3 className="font-semibold text-gray-900">{w.name}</h3>
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${w.waiver_type === 'percentage' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
          {w.waiver_type === 'percentage' ? `${w.waiver_value}%` : `₹${w.waiver_value.toLocaleString()}`}
        </span>
      </div>
      <p className="text-sm text-gray-500 mb-1">{CONDITION_LABELS[w.condition_type] || w.condition_type}</p>
      {w.condition_value && <p className="text-xs text-gray-400 mb-3">Condition: {w.condition_value}</p>}
      {onApply && (
        <button
          className={applied ? 'btn-secondary w-full text-sm opacity-60 cursor-not-allowed' : 'btn-primary w-full text-sm'}
          onClick={() => !applied && onApply(w.id)}
          disabled={applied}
        >
          {applied ? 'Applied' : 'Apply for Waiver'}
        </button>
      )}
    </div>
  );
}

export default function FeeWaivers() {
  const { user } = useAuth();
  const isStudent = user.role === 'student';
  const isAdmin   = ['admin', 'registrar', 'accounts', 'hod'].includes(user.role);

  const defaultTab = isStudent ? 'available' : 'all-apps';
  const [tab, setTab]           = useState(defaultTab);
  const [waivers, setWaivers]   = useState([]);
  const [myApps, setMyApps]     = useState([]);
  const [allApps, setAllApps]   = useState([]);
  const [stats, setStats]       = useState(null);
  const [showAdd, setShowAdd]   = useState(false);
  const [editRow, setEditRow]   = useState(null);
  const [reviewModal, setReviewModal] = useState(null);

  const [form, setForm] = useState({ name: '', waiver_type: 'percentage', waiver_value: '', condition_type: 'manual', condition_value: '', applicable_to: 'all' });

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/fee-waivers')];
      if (isStudent) promises.push(api.get('/fee-waivers/my-applications'));
      if (isAdmin)   promises.push(api.get('/fee-waivers/stats'), api.get('/fee-waivers/applications'));
      const results = await Promise.all(promises);
      setWaivers(results[0].data);
      if (isStudent) setMyApps(results[1]?.data || []);
      if (isAdmin) { setStats(results[1]?.data); setAllApps(results[2]?.data || []); }
    } catch { toast.error('Failed to load data.'); }
  }

  async function handleApply(id) {
    try {
      await api.post(`/fee-waivers/${id}/apply`);
      toast.success('Application submitted!');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Application failed.'); }
  }

  async function handleCreate() {
    if (!form.name || !form.waiver_value) return toast.error('Name and value are required.');
    try {
      await api.post('/fee-waivers', form);
      toast.success('Waiver created!');
      setShowAdd(false);
      setForm({ name: '', waiver_type: 'percentage', waiver_value: '', condition_type: 'manual', condition_value: '', applicable_to: 'all' });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed to create waiver.'); }
  }

  async function handleUpdate() {
    try {
      await api.put(`/fee-waivers/${editRow.id}`, editRow);
      toast.success('Waiver updated!');
      setEditRow(null);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Update failed.'); }
  }

  async function handleDeactivate(id) {
    if (!confirm('Deactivate this waiver?')) return;
    try {
      await api.delete(`/fee-waivers/${id}`);
      toast.success('Waiver deactivated.');
      loadAll();
    } catch { toast.error('Failed.'); }
  }

  async function handleReview(status) {
    try {
      await api.put(`/fee-waivers/applications/${reviewModal.id}/review`, { status, remarks: reviewModal.remarks });
      toast.success(`Application ${status}.`);
      setReviewModal(null);
      loadAll();
    } catch { toast.error('Review failed.'); }
  }

  const appliedIds = new Set(myApps.map(a => a.waiver_id));

  const tabs = isStudent
    ? [{ id: 'available', label: 'Available Waivers' }, { id: 'my-apps', label: 'My Applications' }]
    : [{ id: 'all-apps', label: 'All Applications' }, { id: 'manage', label: 'Manage Waivers' }];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><Tag className="w-6 h-6 text-blue-600" /> Fee Waivers & Concessions</h1>
        {isAdmin && (
          <button className="btn-primary flex items-center gap-2" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" /> Add Waiver
          </button>
        )}
      </div>

      {/* Stats — admin only */}
      {isAdmin && stats && (
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: 'Total Waivers', value: stats.total_waivers, color: 'text-gray-800' },
            { label: 'Active Waivers', value: stats.active_waivers, color: 'text-blue-600' },
            { label: 'Applications', value: stats.total_applications, color: 'text-purple-600' },
            { label: 'Approved', value: stats.approved_applications, color: 'text-green-600' },
          ].map(s => (
            <div key={s.label} className="card text-center">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-sm text-gray-500">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 text-sm font-medium transition-colors ${tab === t.id ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
        {/* Students also see Available Waivers tab with all waivers listed in a grid */}
        {isAdmin && (
          <button onClick={() => setTab('available')}
            className={`px-5 py-2.5 text-sm font-medium transition-colors ${tab === 'available' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>
            Available Waivers
          </button>
        )}
      </div>

      {/* TAB: Available Waivers */}
      {tab === 'available' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {waivers.filter(w => w.is_active).map(w => (
            <WaiverCard key={w.id} w={w} onApply={isStudent ? handleApply : null} applied={appliedIds.has(w.id)} />
          ))}
          {waivers.filter(w => w.is_active).length === 0 && (
            <p className="col-span-3 text-center text-gray-400 py-10">No active waivers available.</p>
          )}
        </div>
      )}

      {/* TAB: My Applications (student) */}
      {tab === 'my-apps' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Waiver</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Type</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Value</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Applied</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Status</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {myApps.length === 0 && <tr><td colSpan={6} className="text-center py-10 text-gray-400">No applications yet.</td></tr>}
              {myApps.map(a => (
                <tr key={a.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium">{a.waiver_name}</td>
                  <td className="py-3 px-4 text-center capitalize">{a.waiver_type}</td>
                  <td className="py-3 px-4 text-center">
                    {a.waiver_type === 'percentage' ? `${a.waiver_value}%` : `₹${a.waiver_value?.toLocaleString()}`}
                  </td>
                  <td className="py-3 px-4 text-center text-gray-500">{new Date(a.applied_at).toLocaleDateString()}</td>
                  <td className="py-3 px-4 text-center"><span className={STATUS_COLORS[a.status]}>{a.status}</span></td>
                  <td className="py-3 px-4 text-gray-500 text-xs">{a.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: All Applications (admin) */}
      {tab === 'all-apps' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Student</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Waiver</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Value</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Applied</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Status</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {allApps.length === 0 && <tr><td colSpan={6} className="text-center py-10 text-gray-400">No applications.</td></tr>}
              {allApps.map(a => (
                <tr key={a.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium">{a.student_name}</td>
                  <td className="py-3 px-4">{a.waiver_name}</td>
                  <td className="py-3 px-4 text-center">
                    {a.waiver_type === 'percentage' ? `${a.waiver_value}%` : `₹${a.waiver_value?.toLocaleString()}`}
                  </td>
                  <td className="py-3 px-4 text-center text-gray-500">{new Date(a.applied_at).toLocaleDateString()}</td>
                  <td className="py-3 px-4 text-center"><span className={STATUS_COLORS[a.status]}>{a.status}</span></td>
                  <td className="py-3 px-4">
                    {a.status === 'pending' && (
                      <button className="text-blue-600 hover:underline text-xs"
                        onClick={() => setReviewModal({ id: a.id, student: a.student_name, waiver: a.waiver_name, remarks: '' })}>
                        Review
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: Manage Waivers (admin) */}
      {tab === 'manage' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Name</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Type / Value</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Condition</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Status</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {waivers.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-gray-400">No waivers defined yet.</td></tr>}
              {waivers.map(w => (
                <tr key={w.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium">{w.name}</td>
                  <td className="py-3 px-4 capitalize">{w.waiver_type}: {w.waiver_type === 'percentage' ? `${w.waiver_value}%` : `₹${w.waiver_value?.toLocaleString()}`}</td>
                  <td className="py-3 px-4">{CONDITION_LABELS[w.condition_type] || w.condition_type}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={w.is_active ? 'px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700' : 'px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500'}>
                      {w.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4 flex gap-2">
                    <button className="text-blue-600 hover:underline text-xs" onClick={() => setEditRow({ ...w })}>Edit</button>
                    {w.is_active && <button className="text-red-500 hover:underline text-xs" onClick={() => handleDeactivate(w.id)}>Deactivate</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Waiver Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Add New Waiver</h2>
              <button onClick={() => setShowAdd(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <input className="input w-full" placeholder="Waiver Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              <div className="grid grid-cols-2 gap-3">
                <select className="input" value={form.waiver_type} onChange={e => setForm(f => ({ ...f, waiver_type: e.target.value }))}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                </select>
                <input className="input" type="number" placeholder={form.waiver_type === 'percentage' ? 'Value (e.g. 25)' : 'Amount (₹)'} value={form.waiver_value} onChange={e => setForm(f => ({ ...f, waiver_value: e.target.value }))} />
              </div>
              <select className="input w-full" value={form.condition_type} onChange={e => setForm(f => ({ ...f, condition_type: e.target.value }))}>
                {Object.entries(CONDITION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="input w-full" placeholder="Condition detail (e.g. CGPA ≥ 8.0)" value={form.condition_value} onChange={e => setForm(f => ({ ...f, condition_value: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <button className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCreate}>Create Waiver</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editRow && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Edit Waiver</h2>
              <button onClick={() => setEditRow(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <input className="input w-full" value={editRow.name} onChange={e => setEditRow(r => ({ ...r, name: e.target.value }))} />
              <div className="grid grid-cols-2 gap-3">
                <select className="input" value={editRow.waiver_type} onChange={e => setEditRow(r => ({ ...r, waiver_type: e.target.value }))}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
                <input className="input" type="number" value={editRow.waiver_value} onChange={e => setEditRow(r => ({ ...r, waiver_value: e.target.value }))} />
              </div>
              <select className="input w-full" value={editRow.condition_type} onChange={e => setEditRow(r => ({ ...r, condition_type: e.target.value }))}>
                {Object.entries(CONDITION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="input w-full" value={editRow.condition_value || ''} onChange={e => setEditRow(r => ({ ...r, condition_value: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <button className="btn-secondary" onClick={() => setEditRow(null)}>Cancel</button>
              <button className="btn-primary" onClick={handleUpdate}>Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Review Application</h2>
              <button onClick={() => setReviewModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <p className="text-sm text-gray-600 mb-1"><strong>Student:</strong> {reviewModal.student}</p>
            <p className="text-sm text-gray-600 mb-3"><strong>Waiver:</strong> {reviewModal.waiver}</p>
            <textarea className="input w-full h-20 resize-none" placeholder="Remarks (optional)"
              value={reviewModal.remarks} onChange={e => setReviewModal(r => ({ ...r, remarks: e.target.value }))} />
            <div className="flex gap-3 mt-4">
              <button className="flex-1 btn-primary bg-green-600 hover:bg-green-700 flex items-center justify-center gap-1" onClick={() => handleReview('approved')}>
                <Check className="w-4 h-4" /> Approve
              </button>
              <button className="flex-1 btn-secondary text-red-600 border-red-300 hover:bg-red-50 flex items-center justify-center gap-1" onClick={() => handleReview('rejected')}>
                <X className="w-4 h-4" /> Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
