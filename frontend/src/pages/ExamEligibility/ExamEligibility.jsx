import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { CheckCircle, XCircle, AlertCircle, RefreshCw, Users, ShieldCheck, ShieldX } from 'lucide-react';

const STATUS_COLORS = {
  eligible:   'bg-green-50 border-green-300 text-green-800',
  ineligible: 'bg-red-50 border-red-300 text-red-800',
};

function StatusBadge({ eligible }) {
  return eligible
    ? <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">Eligible</span>
    : <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">Not Eligible</span>;
}

function CheckIcon({ ok }) {
  return ok
    ? <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
    : <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />;
}

export default function ExamEligibility() {
  const { user } = useAuth();
  const isStudent = user.role === 'student';
  const isAdmin   = ['admin', 'hod', 'registrar'].includes(user.role);

  const [myRecord, setMyRecord]   = useState(null);
  const [minPct, setMinPct]       = useState(75);
  const [allRows, setAllRows]     = useState([]);
  const [stats, setStats]         = useState(null);
  const [loading, setLoading]     = useState(false);
  const [runningAll, setRunningAll] = useState(false);
  const [checkingMe, setCheckingMe] = useState(false);
  const [search, setSearch]       = useState('');

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      if (isStudent) {
        const r = await api.get('/exam-eligibility/my');
        setMyRecord(r.data.record);
        setMinPct(r.data.min_percentage || 75);
      } else if (isAdmin) {
        const [rows, st] = await Promise.all([
          api.get('/exam-eligibility'),
          api.get('/exam-eligibility/stats'),
        ]);
        setAllRows(rows.data);
        setStats(st.data);
      }
    } catch { toast.error('Failed to load eligibility data.'); }
    setLoading(false);
  }

  async function handleCheckMe() {
    setCheckingMe(true);
    try {
      await api.get('/exam-eligibility/my'); // ensure record exists first
      const r = await api.get('/exam-eligibility/my');
      setMyRecord(r.data.record);
      setMinPct(r.data.min_percentage || 75);
      toast.success('Eligibility status refreshed!');
    } catch { toast.error('Failed to check eligibility.'); }
    setCheckingMe(false);
  }

  async function handleCheckAll() {
    setRunningAll(true);
    try {
      const r = await api.post('/exam-eligibility/check-all');
      toast.success(`Checked ${r.data.checked} students — ${r.data.eligible} eligible, ${r.data.ineligible} not eligible.`);
      loadData();
    } catch { toast.error('Batch check failed.'); }
    setRunningAll(false);
  }

  async function handleCheckOne(student_id) {
    try {
      await api.post(`/exam-eligibility/check/${student_id}`);
      toast.success('Eligibility re-checked.');
      loadData();
    } catch { toast.error('Check failed.'); }
  }

  const filtered = allRows.filter(r =>
    !search || r.name?.toLowerCase().includes(search.toLowerCase()) ||
    r.department?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
      <span className="ml-2 text-gray-600">Loading eligibility data…</span>
    </div>
  );

  /* ── STUDENT VIEW ── */
  if (isStudent) {
    const rec = myRecord;
    const isEligible = rec ? rec.is_eligible === 1 : null;
    const att = rec ? rec.attendance_pct : null;
    const feesOk = rec ? rec.fees_cleared === 1 : null;
    const noDuesOk = rec ? rec.no_dues_cleared === 1 : null;

    return (
      <div className="max-w-xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Exam Eligibility</h1>
          <button className="btn-secondary flex items-center gap-2" onClick={handleCheckMe} disabled={checkingMe}>
            <RefreshCw className={`w-4 h-4 ${checkingMe ? 'animate-spin' : ''}`} />
            {checkingMe ? 'Checking…' : 'Check My Eligibility'}
          </button>
        </div>

        {rec === null ? (
          <div className="card text-center py-10 text-gray-500">
            <AlertCircle className="w-10 h-10 mx-auto mb-3 text-gray-400" />
            <p>No eligibility record found. Click "Check My Eligibility" to generate one.</p>
          </div>
        ) : (
          <>
            {/* Main status card */}
            <div className={`card border-2 ${STATUS_COLORS[isEligible ? 'eligible' : 'ineligible']}`}>
              <div className="flex items-center gap-4">
                {isEligible
                  ? <ShieldCheck className="w-12 h-12 text-green-500" />
                  : <ShieldX className="w-12 h-12 text-red-500" />
                }
                <div>
                  <p className="text-lg font-semibold">
                    {isEligible ? 'You are ELIGIBLE for the examination.' : 'You are NOT ELIGIBLE for the examination.'}
                  </p>
                  {rec.checked_at && (
                    <p className="text-sm opacity-70 mt-1">Last checked: {new Date(rec.checked_at).toLocaleString()}</p>
                  )}
                </div>
              </div>
              {!isEligible && rec.block_reason && (
                <div className="mt-4 p-3 bg-red-100 rounded-lg text-sm text-red-700">
                  <strong>Reason(s): </strong>{rec.block_reason}
                </div>
              )}
            </div>

            {/* Checklist */}
            <div className="card space-y-4">
              <h2 className="font-semibold text-gray-800">Eligibility Checklist</h2>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <CheckIcon ok={att === null || att >= minPct} />
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">Attendance ≥ {minPct}%</p>
                    <p className="text-sm text-gray-500">
                      {att !== null ? `Your attendance: ${att.toFixed(1)}%` : 'No attendance data recorded (benefit of doubt applied)'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <CheckIcon ok={feesOk !== false} />
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">Fee Payment Cleared</p>
                    <p className="text-sm text-gray-500">
                      {feesOk ? 'Fee payment confirmed.' : 'Fee payment pending — please pay fees.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <CheckIcon ok={noDuesOk !== false} />
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">No Dues Cleared</p>
                    <p className="text-sm text-gray-500">
                      {noDuesOk ? 'All dues cleared.' : 'Dues pending with one or more departments.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  /* ── ADMIN / HOD / REGISTRAR VIEW ── */
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Exam Eligibility</h1>
        <button className="btn-primary flex items-center gap-2" onClick={handleCheckAll} disabled={runningAll}>
          <RefreshCw className={`w-4 h-4 ${runningAll ? 'animate-spin' : ''}`} />
          {runningAll ? 'Running…' : 'Run Check for All Students'}
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="card text-center">
            <Users className="w-7 h-7 text-blue-500 mx-auto mb-1" />
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            <p className="text-sm text-gray-500">Checked</p>
          </div>
          <div className="card text-center">
            <ShieldCheck className="w-7 h-7 text-green-500 mx-auto mb-1" />
            <p className="text-2xl font-bold text-green-600">{stats.eligible}</p>
            <p className="text-sm text-gray-500">Eligible</p>
          </div>
          <div className="card text-center">
            <ShieldX className="w-7 h-7 text-red-500 mx-auto mb-1" />
            <p className="text-2xl font-bold text-red-600">{stats.ineligible}</p>
            <p className="text-sm text-gray-500">Not Eligible</p>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card">
        <div className="mb-4">
          <input
            className="input w-full max-w-sm"
            placeholder="Search by name or department…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Student</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Department</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Attendance %</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Fees</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">No Dues</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Status</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Block Reason</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="text-center py-10 text-gray-400">No records. Run "Check for All Students" first.</td></tr>
              )}
              {filtered.map(row => (
                <tr key={row.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium text-gray-900">{row.name}</td>
                  <td className="py-3 px-4 text-gray-600">{row.department || '—'}</td>
                  <td className="py-3 px-4 text-center">
                    {row.attendance_pct !== null && row.attendance_pct !== undefined
                      ? <span className={row.attendance_pct < 75 ? 'text-red-600 font-semibold' : 'text-green-600'}>{row.attendance_pct.toFixed(1)}%</span>
                      : <span className="text-gray-400">N/A</span>
                    }
                  </td>
                  <td className="py-3 px-4 text-center">
                    {row.fees_cleared ? <CheckCircle className="w-4 h-4 text-green-500 mx-auto" /> : <XCircle className="w-4 h-4 text-red-500 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {row.no_dues_cleared ? <CheckCircle className="w-4 h-4 text-green-500 mx-auto" /> : <XCircle className="w-4 h-4 text-red-500 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center"><StatusBadge eligible={row.is_eligible} /></td>
                  <td className="py-3 px-4 text-xs text-red-600">{row.block_reason || '—'}</td>
                  <td className="py-3 px-4">
                    <button className="text-blue-600 hover:underline text-xs" onClick={() => handleCheckOne(row.student_id)}>Re-check</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
