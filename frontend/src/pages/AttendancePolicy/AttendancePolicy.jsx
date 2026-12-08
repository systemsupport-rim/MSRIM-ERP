import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Settings, AlertTriangle, ShieldOff, Bell } from 'lucide-react';

export default function AttendancePolicy() {
  const { user } = useAuth();
  const canEdit = ['admin', 'registrar'].includes(user.role);
  const canView = ['admin', 'hod', 'registrar'].includes(user.role);

  const [tab, setTab] = useState('policy');
  const [policies, setPolicies] = useState([]);
  const [violations, setViolations] = useState([]);
  const [atRisk, setAtRisk] = useState([]);
  const [editing, setEditing] = useState(null);  // null = not editing; object = editing that policy
  const [creating, setCreating] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', min_percentage: 75, warning_percentage: 80, action: 'both', notify_parent: true, notify_student: true });

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [pRes, vRes, rRes] = await Promise.all([
        api.get('/attendance-policy'),
        api.get('/attendance-policy/violations'),
        api.get('/attendance-policy/at-risk'),
      ]);
      setPolicies(pRes.data);
      setViolations(vRes.data);
      setAtRisk(rRes.data);
    } catch { /* silent */ }
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.post('/attendance-policy', newForm);
      toast.success('Policy created.');
      setCreating(false);
      setNewForm({ name: '', min_percentage: 75, warning_percentage: 80, action: 'both', notify_parent: true, notify_student: true });
      loadAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to create policy.'); }
  }

  async function handleUpdate(e) {
    e.preventDefault();
    try {
      await api.put(`/attendance-policy/${editing.id}`, editing);
      toast.success('Policy updated.');
      setEditing(null);
      loadAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to update policy.'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this attendance policy?')) return;
    try {
      await api.delete(`/attendance-policy/${id}`);
      toast.success('Policy deleted.');
      loadAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to delete.'); }
  }

  async function handleNotify() {
    setNotifying(true);
    try {
      const res = await api.post('/attendance-policy/notify-violations');
      toast.success(res.data.message);
    } catch (err) { toast.error(err.response?.data?.error || 'Notification failed.'); }
    finally { setNotifying(false); }
  }

  const activePolicy = policies.find(p => p.is_active) || policies[0];

  function pctColor(pct, min, warn) {
    if (pct < min) return 'text-red-600 font-bold';
    if (pct < warn) return 'text-yellow-600 font-semibold';
    return 'text-green-600';
  }

  const tabs = [
    { key: 'policy', label: 'Policy Settings' },
    { key: 'violations', label: `Violations${violations.length > 0 ? ` (${violations.length})` : ''}` },
    { key: 'at-risk', label: `At Risk${atRisk.length > 0 ? ` (${atRisk.length})` : ''}` },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="p-2 bg-orange-50 rounded-lg mt-1">
          <Settings className="w-6 h-6 text-orange-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance Policy</h1>
          <p className="text-gray-500 text-sm mt-0.5">Configure minimum attendance thresholds and manage student violations.</p>
        </div>
      </div>

      {/* Quick summary cards */}
      {activePolicy && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card">
            <p className="text-gray-500 text-sm">Min. Required</p>
            <p className="text-3xl font-bold text-msrim-blue">{activePolicy.min_percentage}%</p>
          </div>
          <div className="card">
            <p className="text-gray-500 text-sm">Warning Level</p>
            <p className="text-3xl font-bold text-yellow-600">{activePolicy.warning_percentage}%</p>
          </div>
          <div className="card">
            <p className="text-gray-500 text-sm">Below Warning</p>
            <p className="text-3xl font-bold text-orange-600">{violations.length}</p>
          </div>
          <div className="card">
            <p className="text-gray-500 text-sm">Exam Blocked (At Risk)</p>
            <p className="text-3xl font-bold text-red-600">{atRisk.length}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === t.key ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Policy Settings Tab */}
      {tab === 'policy' && (
        <div className="space-y-4">
          {/* Create new policy */}
          {canEdit && (
            <div className="flex justify-end">
              <button onClick={() => setCreating(c => !c)} className="btn-primary">
                {creating ? 'Cancel' : '+ New Policy'}
              </button>
            </div>
          )}

          {creating && canEdit && (
            <form onSubmit={handleCreate} className="card space-y-4 border-2 border-msrim-blue/20">
              <h3 className="font-semibold text-gray-800">Create New Policy</h3>
              <PolicyForm form={newForm} setForm={setNewForm} />
              <div className="flex gap-3">
                <button type="submit" className="btn-primary">Create Policy</button>
                <button type="button" onClick={() => setCreating(false)} className="btn-secondary">Cancel</button>
              </div>
            </form>
          )}

          {/* List policies */}
          {policies.length === 0 ? (
            <div className="card text-center py-10 text-gray-400">No attendance policies configured.</div>
          ) : policies.map(p => (
            <div key={p.id} className={`card ${p.is_active ? 'border-l-4 border-l-green-500' : 'opacity-60'}`}>
              {editing?.id === p.id ? (
                <form onSubmit={handleUpdate} className="space-y-4">
                  <PolicyForm form={editing} setForm={setEditing} />
                  <div className="flex gap-3">
                    <button type="submit" className="btn-primary">Save Changes</button>
                    <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
                  </div>
                </form>
              ) : (
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-800">{p.name}</h3>
                        {p.is_active ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Active</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">Inactive</span>
                        )}
                      </div>
                      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-gray-400 text-xs">Min. Attendance</p>
                          <p className="font-semibold text-gray-800">{p.min_percentage}%</p>
                        </div>
                        <div>
                          <p className="text-gray-400 text-xs">Warning At</p>
                          <p className="font-semibold text-yellow-600">{p.warning_percentage}%</p>
                        </div>
                        <div>
                          <p className="text-gray-400 text-xs">Action</p>
                          <p className="font-semibold text-gray-700 capitalize">{p.action}</p>
                        </div>
                        <div>
                          <p className="text-gray-400 text-xs">Notifications</p>
                          <div className="flex gap-1 mt-0.5">
                            {p.notify_student ? <span className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">Student</span> : null}
                            {p.notify_parent ? <span className="text-xs bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded">Parent</span> : null}
                          </div>
                        </div>
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button onClick={() => setEditing({ ...p })} className="btn-secondary text-sm">Edit</button>
                        <button onClick={() => handleDelete(p.id)} className="text-sm text-red-600 hover:text-red-800 px-3 py-1">Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Violations Tab */}
      {tab === 'violations' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-gray-800">Students Below Warning Threshold ({activePolicy?.warning_percentage ?? 80}%)</h2>
              <p className="text-sm text-gray-500 mt-0.5">These students require attention and may need counselling.</p>
            </div>
            <button onClick={handleNotify} disabled={notifying || violations.length === 0}
              className="btn-primary flex items-center gap-2">
              <Bell className="w-4 h-4" />
              {notifying ? 'Sending...' : 'Send Notifications'}
            </button>
          </div>

          {violations.length === 0 ? (
            <div className="card text-center py-10">
              <p className="text-green-600 font-medium">No violations found.</p>
              <p className="text-gray-400 text-sm mt-1">All students are above the warning threshold, or no attendance data is available.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Roll No.</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Enrollment No.</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Attendance %</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {violations.map(v => (
                    <tr key={v.user_id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{v.name}</td>
                      <td className="px-4 py-3 text-gray-600">{v.roll_number || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{v.enrollment_number || '—'}</td>
                      <td className={`px-4 py-3 ${pctColor(v.attendance_pct, activePolicy?.min_percentage ?? 75, activePolicy?.warning_percentage ?? 80)}`}>
                        {v.attendance_pct}%
                      </td>
                      <td className="px-4 py-3">
                        {v.attendance_pct < (activePolicy?.min_percentage ?? 75) ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 flex items-center gap-1 w-fit">
                            <ShieldOff className="w-3 h-3" />Exam Risk
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 flex items-center gap-1 w-fit">
                            <AlertTriangle className="w-3 h-3" />Warning
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* At Risk Tab */}
      {tab === 'at-risk' && (
        <div>
          <div className="mb-4">
            <h2 className="font-semibold text-gray-800">Students Below Minimum Threshold ({activePolicy?.min_percentage ?? 75}%)</h2>
            <p className="text-sm text-gray-500 mt-0.5">These students are below the minimum attendance requirement and are at risk of exam debarment.</p>
          </div>

          {atRisk.length === 0 ? (
            <div className="card text-center py-10">
              <p className="text-green-600 font-medium">No students at risk.</p>
              <p className="text-gray-400 text-sm mt-1">All students meet the minimum attendance requirement, or no attendance data is available.</p>
            </div>
          ) : (
            <>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4 flex gap-3">
                <ShieldOff className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-red-800">
                  <strong>{atRisk.length} student(s)</strong> are below the minimum attendance of {activePolicy?.min_percentage ?? 75}%. As per policy, the action is <strong className="capitalize">{activePolicy?.action || 'both'}</strong>.
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Roll No.</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Enrollment No.</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Attendance %</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Shortfall</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {atRisk.map(v => (
                      <tr key={v.user_id} className="hover:bg-red-50 bg-red-50/30">
                        <td className="px-4 py-3 font-medium text-gray-800">{v.name}</td>
                        <td className="px-4 py-3 text-gray-600">{v.roll_number || '—'}</td>
                        <td className="px-4 py-3 text-gray-600">{v.enrollment_number || '—'}</td>
                        <td className="px-4 py-3 text-red-600 font-bold">{v.attendance_pct}%</td>
                        <td className="px-4 py-3 text-red-700 font-semibold">
                          -{((activePolicy?.min_percentage ?? 75) - v.attendance_pct).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Reusable policy form fields component
function PolicyForm({ form, setForm }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2">
        <label className="block text-sm font-medium text-gray-700 mb-1">Policy Name <span className="text-red-500">*</span></label>
        <input className="input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Standard Attendance Policy 2024" />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Attendance % <span className="text-red-500">*</span></label>
        <input type="number" className="input" min={0} max={100} step={0.5} required
          value={form.min_percentage} onChange={e => setForm(f => ({ ...f, min_percentage: parseFloat(e.target.value) }))} />
        <p className="text-xs text-gray-400 mt-1">Students below this % are exam-blocked.</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Warning Threshold % <span className="text-red-500">*</span></label>
        <input type="number" className="input" min={0} max={100} step={0.5} required
          value={form.warning_percentage} onChange={e => setForm(f => ({ ...f, warning_percentage: parseFloat(e.target.value) }))} />
        <p className="text-xs text-gray-400 mt-1">Students below this % receive warnings.</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Action on Violation</label>
        <select className="input" value={form.action} onChange={e => setForm(f => ({ ...f, action: e.target.value }))}>
          <option value="notify">Notify Only</option>
          <option value="block_exam">Block from Exam</option>
          <option value="both">Both (Notify + Block)</option>
        </select>
      </div>

      <div className="flex flex-col gap-3 justify-center">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 rounded" checked={!!form.notify_student}
            onChange={e => setForm(f => ({ ...f, notify_student: e.target.checked }))} />
          <span className="text-sm text-gray-700">Notify Student</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 rounded" checked={!!form.notify_parent}
            onChange={e => setForm(f => ({ ...f, notify_parent: e.target.checked }))} />
          <span className="text-sm text-gray-700">Notify Parent</span>
        </label>
      </div>

      <div className="sm:col-span-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 rounded" checked={!!form.is_active}
            onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} />
          <span className="text-sm font-medium text-gray-700">Set as Active Policy</span>
        </label>
      </div>
    </div>
  );
}
