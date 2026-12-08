import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { QrCode, Users, CheckCircle, Clock, X, LogIn } from 'lucide-react';

const PASS_TYPES = {
  od: 'On Duty (OD)',
  medical: 'Medical',
  personal: 'Personal',
  emergency: 'Emergency',
  hostel_outpass: 'Hostel Out-Pass',
};

const STATUS_PILL = {
  pending:  'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  skipped:  'bg-gray-100 text-gray-500',
};

function StepPill({ label, status }) {
  const icon = status === 'approved' ? '✓' : status === 'rejected' ? '✗' : '⏳';
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_PILL[status] || STATUS_PILL.pending}`}>
      {icon} {label}
    </span>
  );
}

export default function GatePass() {
  const { user } = useAuth();
  const isStudent = user.role === 'student';
  const isAdmin   = ['admin', 'hod', 'registrar'].includes(user.role);
  const canApprove = ['admin', 'hod', 'faculty'].includes(user.role);

  const defaultTab = isStudent ? 'apply' : (canApprove ? 'approve' : 'all');
  const [tab, setTab] = useState(defaultTab);
  const [passes, setPasses] = useState([]);
  const [stats, setStats] = useState(null);
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(false);

  const tabs = [
    ...(isStudent ? [['apply', 'Apply for Pass'], ['my', 'My Passes']] : []),
    ...(canApprove ? [['approve', 'Approve Passes']] : []),
    ...(isAdmin ? [['all', 'All Passes'], ['visitors', 'Visitor Log']] : []),
  ];

  useEffect(() => { loadData(); }, [tab]);

  async function loadData() {
    try {
      const [s] = await Promise.all([api.get('/gate-pass/stats')]);
      setStats(s.data);
      if (tab === 'my' || tab === 'apply') {
        const r = await api.get('/gate-pass');
        setPasses(r.data);
      } else if (tab === 'approve') {
        const r = await api.get('/gate-pass?status=pending');
        setPasses(r.data);
      } else if (tab === 'all') {
        const r = await api.get('/gate-pass');
        setPasses(r.data);
      } else if (tab === 'visitors' && isAdmin) {
        const r = await api.get('/gate-pass/visitors');
        setVisitors(r.data);
      }
    } catch { /* silent */ }
  }

  async function handleMentorApprove(id) {
    try {
      await api.put(`/gate-pass/${id}/mentor-approve`);
      toast.success('Mentor approval recorded.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleHodApprove(id) {
    try {
      await api.put(`/gate-pass/${id}/hod-approve`);
      toast.success('HOD approval recorded.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleReject(id) {
    if (!confirm('Reject this pass application?')) return;
    try {
      await api.put(`/gate-pass/${id}/reject`);
      toast.success('Pass rejected.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCheckout(id) {
    try {
      await api.put(`/gate-pass/visitors/${id}/checkout`);
      toast.success('Visitor checked out.');
      loadData();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myPasses = isStudent ? passes : [];
  const pendingPasses = canApprove ? passes.filter(p => p.final_status === 'pending') : [];
  const allPasses = isAdmin ? passes : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Gate Pass / Out-Pass</h1>
        <p className="text-gray-500 text-sm mt-1">Manage student passes and visitor access</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Passes</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Pending</p><p className="text-3xl font-bold text-yellow-600">{stats.pending}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Approved Today</p><p className="text-3xl font-bold text-green-600">{stats.approved_today}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Visitors Today</p><p className="text-3xl font-bold text-purple-600">{stats.visitors_today}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit flex-wrap">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {/* Apply Tab */}
      {tab === 'apply' && isStudent && (
        <ApplyForm onSubmitted={() => { loadData(); setTab('my'); }} />
      )}

      {/* My Passes Tab */}
      {tab === 'my' && isStudent && (
        <div className="space-y-3">
          {myPasses.length === 0 ? (
            <div className="card text-center py-16 text-gray-400">
              <QrCode className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No passes applied yet.</p>
              <button className="btn-primary mt-4" onClick={() => setTab('apply')}>Apply for a Pass</button>
            </div>
          ) : myPasses.map(p => <PassCard key={p.id} pass={p} />)}
        </div>
      )}

      {/* Approve Passes Tab */}
      {tab === 'approve' && canApprove && (
        <div className="card overflow-auto">
          <h2 className="font-semibold text-lg mb-4">Pending Approvals</h2>
          {pendingPasses.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No pending passes to approve.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Reason</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Dates</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pendingPasses.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{p.student_name || '—'}<div className="text-xs text-gray-400">{p.usn}</div></td>
                    <td className="px-4 py-3"><span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-medium">{PASS_TYPES[p.pass_type] || p.pass_type}</span></td>
                    <td className="px-4 py-3 max-w-xs truncate text-gray-600">{p.reason}</td>
                    <td className="px-4 py-3 text-gray-500">{p.from_date}{p.to_date && p.to_date !== p.from_date ? ` → ${p.to_date}` : ''}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <StepPill label="Mentor" status={p.mentor_status} />
                        <StepPill label="HOD" status={p.hod_status} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 flex-wrap">
                        {['faculty'].includes(user.role) && p.mentor_status === 'pending' && (
                          <button onClick={() => handleMentorApprove(p.id)} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded font-medium hover:bg-green-200">Mentor Approve</button>
                        )}
                        {['admin', 'hod'].includes(user.role) && p.hod_status === 'pending' && (
                          <button onClick={() => handleHodApprove(p.id)} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded font-medium hover:bg-green-200">HOD Approve</button>
                        )}
                        <button onClick={() => handleReject(p.id)} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded font-medium hover:bg-red-200">Reject</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* All Passes Tab */}
      {tab === 'all' && isAdmin && (
        <div className="card overflow-auto">
          <h2 className="font-semibold text-lg mb-4">All Passes</h2>
          {allPasses.length === 0 ? (
            <div className="text-center py-16 text-gray-400"><p>No passes found.</p></div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Reason</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Dates</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Approval Steps</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">QR Code</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {allPasses.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{p.student_name || '—'}<div className="text-xs text-gray-400">{p.usn}</div></td>
                    <td className="px-4 py-3"><span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-medium">{PASS_TYPES[p.pass_type] || p.pass_type}</span></td>
                    <td className="px-4 py-3 max-w-xs truncate text-gray-600">{p.reason}</td>
                    <td className="px-4 py-3 text-gray-500">{p.from_date}{p.to_date && p.to_date !== p.from_date ? ` → ${p.to_date}` : ''}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <StepPill label="Mentor" status={p.mentor_status} />
                        <StepPill label="HOD" status={p.hod_status} />
                        <StepPill label="Final" status={p.final_status} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-gray-500">{p.qr_code}</td>
                    <td className="px-4 py-3 text-gray-500">{p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Visitor Log Tab */}
      {tab === 'visitors' && isAdmin && (
        <div className="space-y-6">
          <VisitorForm onLogged={loadData} />
          <div className="card overflow-auto">
            <h2 className="font-semibold text-lg mb-4">Visitor Log</h2>
            {visitors.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No visitors logged.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Visitor</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Phone</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Purpose</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Meeting</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Badge</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Check-In</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Check-Out</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visitors.map(v => (
                    <tr key={v.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{v.visitor_name}</td>
                      <td className="px-4 py-3 text-gray-500">{v.visitor_phone || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{v.purpose}</td>
                      <td className="px-4 py-3 text-gray-500">{v.person_to_meet || '—'}{v.department ? ` (${v.department})` : ''}</td>
                      <td className="px-4 py-3 font-mono text-xs">{v.badge_number || '—'}</td>
                      <td className="px-4 py-3 text-gray-500">{v.check_in ? new Date(v.check_in).toLocaleString() : '—'}</td>
                      <td className="px-4 py-3">
                        {v.check_out ? (
                          <span className="text-green-600 text-xs">{new Date(v.check_out).toLocaleString()}</span>
                        ) : (
                          <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full text-xs font-medium">On Campus</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {!v.check_out && (
                          <button onClick={() => handleCheckout(v.id)} className="flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded font-medium hover:bg-blue-200">
                            <LogIn className="w-3 h-3" /> Check Out
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PassCard({ pass }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-medium">{PASS_TYPES[pass.pass_type] || pass.pass_type}</span>
          <p className="font-medium mt-2">{pass.reason}</p>
          {pass.destination && <p className="text-sm text-gray-500 mt-0.5">Destination: {pass.destination}</p>}
        </div>
        <div className="flex flex-col gap-1 items-end shrink-0">
          <StepPill label="Mentor" status={pass.mentor_status} />
          <StepPill label="HOD" status={pass.hod_status} />
          <StepPill label="Final" status={pass.final_status} />
        </div>
      </div>
      <div className="flex gap-4 mt-3 pt-3 border-t border-gray-100 text-xs text-gray-400">
        <span>{pass.from_date}{pass.to_date && pass.to_date !== pass.from_date ? ` → ${pass.to_date}` : ''}</span>
        {pass.from_time && <span>{pass.from_time}{pass.to_time ? ` – ${pass.to_time}` : ''}</span>}
        <span className="font-mono">{pass.qr_code}</span>
      </div>
    </div>
  );
}

function ApplyForm({ onSubmitted }) {
  const [form, setForm] = useState({ pass_type: 'personal', reason: '', from_date: '', to_date: '', from_time: '', to_time: '', destination: '' });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/gate-pass', form);
      toast.success('Pass application submitted.');
      setForm({ pass_type: 'personal', reason: '', from_date: '', to_date: '', from_time: '', to_time: '', destination: '' });
      onSubmitted();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to submit'); }
    finally { setLoading(false); }
  }

  return (
    <div className="card max-w-2xl">
      <h2 className="font-semibold text-lg mb-4">Apply for Out-Pass</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Pass Type *</label>
            <select required value={form.pass_type} onChange={e => set('pass_type', e.target.value)} className="input w-full">
              {Object.entries(PASS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Destination</label>
            <input value={form.destination} onChange={e => set('destination', e.target.value)} className="input w-full" placeholder="Where are you going?" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Reason *</label>
          <textarea required value={form.reason} onChange={e => set('reason', e.target.value)} className="input w-full" rows={3} placeholder="Explain the reason for your pass request." />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">From Date *</label>
            <input required type="date" value={form.from_date} onChange={e => set('from_date', e.target.value)} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">To Date</label>
            <input type="date" value={form.to_date} onChange={e => set('to_date', e.target.value)} className="input w-full" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">From Time</label>
            <input type="time" value={form.from_time} onChange={e => set('from_time', e.target.value)} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">To Time</label>
            <input type="time" value={form.to_time} onChange={e => set('to_time', e.target.value)} className="input w-full" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Submitting…' : 'Submit Application'}</button>
        </div>
      </form>
    </div>
  );
}

function VisitorForm({ onLogged }) {
  const [form, setForm] = useState({ visitor_name: '', visitor_phone: '', visitor_id_type: '', visitor_id_number: '', purpose: '', person_to_meet: '', department: '', badge_number: '' });
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/gate-pass/visitors', form);
      toast.success('Visitor logged.');
      setForm({ visitor_name: '', visitor_phone: '', visitor_id_type: '', visitor_id_number: '', purpose: '', person_to_meet: '', department: '', badge_number: '' });
      setShow(false);
      onLogged();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <button onClick={() => setShow(s => !s)} className="btn-primary">
        {show ? 'Cancel' : '+ Log New Visitor'}
      </button>
      {show && (
        <div className="card mt-4 max-w-2xl">
          <h2 className="font-semibold text-lg mb-4">Log Visitor Entry</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Visitor Name *</label>
                <input required value={form.visitor_name} onChange={e => set('visitor_name', e.target.value)} className="input w-full" placeholder="Full name" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Phone</label>
                <input value={form.visitor_phone} onChange={e => set('visitor_phone', e.target.value)} className="input w-full" placeholder="Mobile number" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">ID Type</label>
                <select value={form.visitor_id_type} onChange={e => set('visitor_id_type', e.target.value)} className="input w-full">
                  <option value="">— Select —</option>
                  {['Aadhaar', 'PAN', 'Passport', 'Driving License', 'Voter ID', 'Other'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">ID Number</label>
                <input value={form.visitor_id_number} onChange={e => set('visitor_id_number', e.target.value)} className="input w-full" placeholder="ID number" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Purpose *</label>
              <input required value={form.purpose} onChange={e => set('purpose', e.target.value)} className="input w-full" placeholder="Reason for visit" />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Person to Meet</label>
                <input value={form.person_to_meet} onChange={e => set('person_to_meet', e.target.value)} className="input w-full" placeholder="Name" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Department</label>
                <input value={form.department} onChange={e => set('department', e.target.value)} className="input w-full" placeholder="Department" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Badge No.</label>
                <input value={form.badge_number} onChange={e => set('badge_number', e.target.value)} className="input w-full" placeholder="Badge #" />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setShow(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Logging…' : 'Log Visitor'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
