import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { CheckCircle, Clock, XCircle, Award, X } from 'lucide-react';

const DEPARTMENTS = [
  { key: 'library', label: 'Library',  col: 'library_status',  rem: 'library_remarks',  roles: ['librarian', 'admin'] },
  { key: 'fees',    label: 'Fees',     col: 'fees_status',     rem: 'fees_remarks',     roles: ['accounts', 'admin'] },
  { key: 'hostel',  label: 'Hostel',   col: 'hostel_status',   rem: 'hostel_remarks',   roles: ['admin', 'registrar'] },
  { key: 'lab',     label: 'Lab',      col: 'lab_status',      rem: 'lab_remarks',      roles: ['faculty', 'hod', 'admin'] },
  { key: 'sports',  label: 'Sports',   col: 'sports_status',   rem: 'sports_remarks',   roles: ['admin'] },
];

const STATUS_STYLES = {
  cleared: { pill: 'bg-green-100 text-green-700', icon: <CheckCircle className="w-5 h-5 text-green-500" />, card: 'border-green-200 bg-green-50' },
  pending: { pill: 'bg-yellow-100 text-yellow-700', icon: <Clock className="w-5 h-5 text-yellow-500" />, card: 'border-yellow-200 bg-yellow-50' },
  hold:    { pill: 'bg-red-100 text-red-700',    icon: <XCircle className="w-5 h-5 text-red-500" />,    card: 'border-red-200 bg-red-50' },
};

function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.pending;
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${s.pill}`}>{status}</span>;
}

export default function NoDues() {
  const { user } = useAuth();
  const isStudent = user.role === 'student';
  const isAdmin   = ['admin', 'registrar', 'hod'].includes(user.role);
  const isDept    = ['librarian', 'accounts', 'faculty', 'hod', 'admin', 'registrar'].includes(user.role);

  const [myRecord, setMyRecord] = useState(null);
  const [allRecords, setAllRecords] = useState([]);
  const [stats, setStats] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');
  const [updateModal, setUpdateModal] = useState(null);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      if (isStudent) {
        const r = await api.get('/no-dues/my');
        setMyRecord(r.data);
      }
      if (isDept) {
        const [all, s] = await Promise.all([api.get('/no-dues'), api.get('/no-dues/stats')]);
        setAllRecords(all.data);
        setStats(s.data);
      }
    } catch { /* silent */ }
  }

  async function handleInitAll() {
    if (!confirm('Initialize no-dues records for all students without one?')) return;
    try {
      const r = await api.post('/no-dues/init-all');
      toast.success(r.data.message);
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const filtered = filterStatus
    ? allRecords.filter(r => r.overall_status === filterStatus)
    : allRecords;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">No Dues / Clearance</h1>
          <p className="text-gray-500 text-sm mt-1">Track and manage student clearance from all departments</p>
        </div>
        {user.role === 'admin' && (
          <button onClick={handleInitAll} className="btn-secondary">Initialize All Students</button>
        )}
      </div>

      {/* Stats — admin/dept */}
      {stats && isDept && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Students</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Cleared</p><p className="text-3xl font-bold text-green-600">{stats.cleared}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Pending</p><p className="text-3xl font-bold text-yellow-600">{stats.pending}</p></div>
          <div className="card">
            <p className="text-gray-500 text-sm mb-2">By Department</p>
            {DEPARTMENTS.map(d => (
              <div key={d.key} className="flex justify-between text-xs">
                <span className="text-gray-500">{d.label}</span>
                <span className="text-green-600 font-medium">{stats.by_dept?.[d.key] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Student view */}
      {isStudent && myRecord && (
        <div className="space-y-6">
          {myRecord.overall_status === 'cleared' && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-5 flex items-center gap-4">
              <Award className="w-10 h-10 text-green-500 shrink-0" />
              <div>
                <p className="font-bold text-green-800 text-lg">All Clear — Clearance Certificate Issued</p>
                <p className="text-green-700 text-sm mt-0.5">All departments have cleared your dues. Cleared on {myRecord.cleared_at ? new Date(myRecord.cleared_at).toLocaleDateString() : '—'}.</p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DEPARTMENTS.map(dept => {
              const status = myRecord[dept.col] || 'pending';
              const remarks = myRecord[dept.rem];
              const s = STATUS_STYLES[status] || STATUS_STYLES.pending;
              return (
                <div key={dept.key} className={`border rounded-xl p-5 ${s.card}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {s.icon}
                      <span className="font-semibold">{dept.label}</span>
                    </div>
                    <StatusBadge status={status} />
                  </div>
                  {remarks && <p className="text-sm text-gray-600 mt-2 italic">"{remarks}"</p>}
                  {!remarks && status === 'pending' && <p className="text-xs text-gray-400">Awaiting clearance</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Admin / Dept view */}
      {isDept && (
        <div className="card overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg">All Students</h2>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="input text-sm">
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="cleared">Cleared</option>
            </select>
          </div>
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No records found.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Dept</th>
                  {DEPARTMENTS.map(d => (
                    <th key={d.key} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{d.label}</th>
                  ))}
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Overall</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{r.name}<div className="text-xs text-gray-400">{r.usn}</div></td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{r.department}</td>
                    {DEPARTMENTS.map(d => (
                      <td key={d.key} className="px-4 py-3">
                        <StatusBadge status={r[d.col] || 'pending'} />
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <StatusBadge status={r.overall_status || 'pending'} />
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setUpdateModal(r)} className="text-xs text-msrim-blue font-medium hover:underline">Update</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {updateModal && (
        <UpdateModal
          record={updateModal}
          userRole={user.role}
          onClose={() => { setUpdateModal(null); loadData(); }}
        />
      )}
    </div>
  );
}

function UpdateModal({ record, userRole, onClose }) {
  const allowedDepts = DEPARTMENTS.filter(d => d.roles.includes(userRole));
  const [form, setForm] = useState({ department: allowedDepts[0]?.key || '', status: 'cleared', remarks: '' });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/no-dues/${record.student_id}/update`, form);
      toast.success('No-dues record updated.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-xl">Update No-Dues</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm">
            <p className="font-medium">{record.name}</p>
            <p className="text-gray-500 text-xs">{record.usn} · {record.department}</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Department *</label>
            <select required value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} className="input w-full">
              {allowedDepts.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Status *</label>
            <select required value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="input w-full">
              <option value="cleared">Cleared</option>
              <option value="hold">Hold</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Remarks</label>
            <textarea value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} className="input w-full" rows={3}
              placeholder="Optional remarks (e.g. 'Book returned', 'Fine pending')" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
