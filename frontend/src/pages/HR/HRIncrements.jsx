import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { TrendingUp, Plus, CheckCircle, XCircle } from 'lucide-react';

const TYPE_COLORS = {
  increment: 'bg-green-100 text-green-700',
  promotion: 'bg-blue-100 text-blue-700',
  demotion: 'bg-red-100 text-red-700',
  designation_change: 'bg-purple-100 text-purple-700',
};
const STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

export default function HRIncrements() {
  const { user } = useAuth();
  const canManage = ['admin', 'registrar', 'hod'].includes(user.role);
  const canApprove = ['admin', 'registrar'].includes(user.role);

  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState(null);
  const [staff, setStaff] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    employee_id: '', type: 'increment',
    old_designation: '', new_designation: '',
    old_salary: '', new_salary: '',
    effective_date: '', reason: '',
  });

  useEffect(() => { fetchData(); loadStaff(); }, [statusFilter]);

  async function fetchData() {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const [r, s] = await Promise.all([
        api.get('/increments', { params }),
        api.get('/increments/stats'),
      ]);
      setRecords(r.data); setStats(s.data);
    } finally { setLoading(false); }
  }

  async function loadStaff() {
    try {
      const res = await api.get('/hr/attendance');
      // Extract unique staff from attendance data as fallback; prefer hr stats endpoint
      // Use faculty endpoint which reliably lists all faculty
      const fac = await api.get('/faculty');
      const list = (fac.data || []).map(f => ({ id: f.user_id || f.id, name: f.name }));
      setStaff(list);
    } catch { setStaff([]); }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await api.post('/increments', form);
      toast.success('Increment record created');
      setShowModal(false);
      setForm({ employee_id: '', type: 'increment', old_designation: '', new_designation: '', old_salary: '', new_salary: '', effective_date: '', reason: '' });
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleApprove(id) {
    try { await api.put(`/increments/${id}/approve`); toast.success('Approved'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleReject(id) {
    try { await api.put(`/increments/${id}/reject`); toast.success('Rejected'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this record?')) return;
    try { await api.delete(`/increments/${id}`); toast.success('Deleted'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  const incrementPct = (old_s, new_s) => {
    const o = parseFloat(old_s), n = parseFloat(new_s);
    if (!o || !n) return '—';
    return `${((n - o) / o * 100).toFixed(1)}%`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Employee Increments & Promotions</h1>
          <p className="text-gray-500 text-sm mt-1">Manage salary increments, promotions and designation changes</p>
        </div>
        {canManage && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> New Record
          </button>
        )}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Records', value: stats.total },
            { label: 'Pending', value: stats.pending, yellow: true },
            { label: 'Approved', value: stats.approved },
            { label: 'Total Increment', value: `₹${Number(stats.totalIncrementAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
          ].map(s => (
            <div key={s.label} className="card">
              <p className="text-gray-500 text-sm">{s.label}</p>
              <p className={`text-3xl font-bold ${s.yellow && s.value > 0 ? 'text-yellow-600' : 'text-msrim-blue'}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filter */}
      <div className="flex gap-3 items-center">
        <span className="text-sm text-gray-600 font-medium">Filter:</span>
        {['', 'pending', 'approved', 'rejected'].map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${statusFilter === s ? 'bg-msrim-blue text-white border-msrim-blue' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                {['Employee', 'Type', 'Old → New Salary', 'Increment %', 'Effective Date', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {records.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No records found.</td></tr>}
              {records.map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{r.employee_name}</p>
                    <p className="text-xs text-gray-400">{r.employee_role}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[r.type] || 'bg-gray-100 text-gray-700'}`}>
                      {r.type.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className="text-gray-500">₹{Number(r.old_salary).toLocaleString('en-IN')}</span>
                    <span className="mx-2 text-gray-400">→</span>
                    <span className="font-semibold text-gray-900">₹{Number(r.new_salary).toLocaleString('en-IN')}</span>
                  </td>
                  <td className="px-4 py-3 font-medium text-green-700">{incrementPct(r.old_salary, r.new_salary)}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{r.effective_date}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[r.status] || 'bg-gray-100 text-gray-700'}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 items-center">
                      {canApprove && r.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(r.id)} title="Approve" className="text-green-600 hover:text-green-800">
                            <CheckCircle size={16} />
                          </button>
                          <button onClick={() => handleReject(r.id)} title="Reject" className="text-red-500 hover:text-red-700">
                            <XCircle size={16} />
                          </button>
                        </>
                      )}
                      {user.role === 'admin' && (
                        <button onClick={() => handleDelete(r.id)} className="text-xs text-red-400 hover:text-red-600">Del</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Increment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-4">New Increment / Promotion Record</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 font-medium">Employee *</label>
                {staff.length > 0 ? (
                  <select className="input w-full mt-1" value={form.employee_id} onChange={e => setForm({ ...form, employee_id: e.target.value })} required>
                    <option value="">Select Employee</option>
                    {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                ) : (
                  <input className="input w-full mt-1" placeholder="Employee ID" value={form.employee_id} onChange={e => setForm({ ...form, employee_id: e.target.value })} required />
                )}
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium">Type *</label>
                <select className="input w-full mt-1" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                  <option value="increment">Increment</option>
                  <option value="promotion">Promotion</option>
                  <option value="demotion">Demotion</option>
                  <option value="designation_change">Designation Change</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500 font-medium">Old Designation</label>
                  <input className="input w-full mt-1" placeholder="e.g. Assistant Professor" value={form.old_designation} onChange={e => setForm({ ...form, old_designation: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium">New Designation</label>
                  <input className="input w-full mt-1" placeholder="e.g. Associate Professor" value={form.new_designation} onChange={e => setForm({ ...form, new_designation: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500 font-medium">Old Salary (₹) *</label>
                  <input className="input w-full mt-1" type="number" min="0" placeholder="0" value={form.old_salary} onChange={e => setForm({ ...form, old_salary: e.target.value })} required />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium">New Salary (₹) *</label>
                  <input className="input w-full mt-1" type="number" min="0" placeholder="0" value={form.new_salary} onChange={e => setForm({ ...form, new_salary: e.target.value })} required />
                </div>
              </div>
              {form.old_salary && form.new_salary && (
                <p className="text-sm text-green-700 font-medium">
                  Increment: {incrementPct(form.old_salary, form.new_salary)}
                </p>
              )}
              <div>
                <label className="text-xs text-gray-500 font-medium">Effective Date *</label>
                <input className="input w-full mt-1" type="date" value={form.effective_date} onChange={e => setForm({ ...form, effective_date: e.target.value })} required />
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium">Reason</label>
                <textarea className="input w-full mt-1" rows={2} placeholder="Reason for increment/promotion..." value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">Create Record</button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
