import { useState, useEffect, useRef } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { DollarSign, Plus, FileText, Users, Settings, Printer, ChevronDown } from 'lucide-react';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const STATUS_COLORS = { draft:'bg-gray-100 text-gray-600', processing:'bg-yellow-100 text-yellow-700', processed:'bg-blue-100 text-blue-700', approved:'bg-purple-100 text-purple-700', paid:'bg-green-100 text-green-700' };
const fmt = n => n != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—';

function PaySlip({ slip, onClose }) {
  const printRef = useRef();
  function handlePrint() {
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>Pay Slip</title><style>
      body{font-family:Arial,sans-serif;margin:20px;color:#111}
      .header{text-align:center;border-bottom:2px solid #003087;padding-bottom:12px;margin-bottom:16px}
      .title{font-size:20px;font-weight:bold;color:#003087}
      .sub{font-size:13px;color:#555}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{padding:7px 10px;text-align:left;border:1px solid #ddd;font-size:13px}
      th{background:#f0f4ff;font-weight:600}
      .total{font-weight:bold;background:#e8f5e9}
      .net{font-size:16px;font-weight:bold;color:#003087;text-align:right;margin-top:12px}
      .footer{margin-top:24px;font-size:11px;color:#888;text-align:center}
    </style></head><body>${printRef.current.innerHTML}</body></html>`);
    w.document.close();
    w.print();
  }
  if (!slip) return null;
  const monthName = MONTHS[(slip.run_month || 1) - 1];
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="font-bold text-gray-800">Pay Slip — {monthName} {slip.run_year}</h2>
          <div className="flex gap-2">
            <button onClick={handlePrint} className="flex items-center gap-1 bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-blue-700"><Printer size={14}/> Print</button>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl px-2">×</button>
          </div>
        </div>
        <div className="p-6" ref={printRef}>
          <div className="header text-center border-b-2 border-blue-800 pb-3 mb-4">
            <div className="title text-xl font-bold text-blue-800">MS Ramaiah Institute of Management</div>
            <div className="sub text-sm text-gray-500">Pay Slip for the Month of {monthName} {slip.run_year}</div>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
            <div><span className="text-gray-500">Employee Name:</span> <strong>{slip.name}</strong></div>
            <div><span className="text-gray-500">Department:</span> <strong>{slip.department || '—'}</strong></div>
            <div><span className="text-gray-500">Designation:</span> <strong>{slip.designation || '—'}</strong></div>
            <div><span className="text-gray-500">Days Worked:</span> <strong>{slip.days_worked}/{slip.days_in_month}</strong></div>
          </div>
          <table className="w-full border-collapse border border-gray-200 text-sm">
            <thead>
              <tr className="bg-blue-50">
                <th className="border p-2 text-left">Earnings</th>
                <th className="border p-2 text-right">Amount (₹)</th>
                <th className="border p-2 text-left">Deductions</th>
                <th className="border p-2 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Basic Salary', slip.basic, 'Provident Fund (12%)', slip.pf_employee],
                ['HRA', slip.hra, 'ESI (0.75%)', slip.esi_employee],
                ['DA', slip.da, 'Professional Tax', slip.professional_tax],
                ['Transport Allowance', slip.ta, 'TDS', slip.tds],
                ['Medical Allowance', slip.medical_allowance, 'Advance Deduction', slip.advance_deduction],
                ['Special Allowance', slip.special_allowance, 'Other Deductions', slip.other_deductions],
                ['Other Earnings', slip.other_earnings, '', null],
              ].map(([e, ev, d, dv], i) => (
                <tr key={i}>
                  <td className="border p-2">{e}</td>
                  <td className="border p-2 text-right">{ev ? Number(ev).toLocaleString('en-IN') : '—'}</td>
                  <td className="border p-2">{d}</td>
                  <td className="border p-2 text-right">{dv ? Number(dv).toLocaleString('en-IN') : dv === 0 ? '—' : '—'}</td>
                </tr>
              ))}
              <tr className="font-bold bg-gray-50">
                <td className="border p-2">Gross Salary</td>
                <td className="border p-2 text-right">{Number(slip.gross_salary).toLocaleString('en-IN')}</td>
                <td className="border p-2">Total Deductions</td>
                <td className="border p-2 text-right">{Number(slip.total_deductions).toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>
          <div className="text-right mt-4 text-lg font-bold text-blue-800">
            Net Salary: ₹{Number(slip.net_salary).toLocaleString('en-IN')}
          </div>
          {slip.remarks && <p className="text-xs text-gray-500 mt-3">Remarks: {slip.remarks}</p>}
          <div className="mt-6 text-xs text-gray-400 text-center border-t pt-3">
            This is a computer-generated pay slip. No signature required.
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Payroll() {
  const { user } = useAuth();
  const [tab, setTab] = useState('runs');
  const [runs, setRuns] = useState([]);
  const [structures, setStructures] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedRun, setSelectedRun] = useState(null);
  const [runDetail, setRunDetail] = useState(null);
  const [mySlips, setMySlips] = useState([]);
  const [slip, setSlip] = useState(null);
  const [showNewRun, setShowNewRun] = useState(false);
  const [showNewStructure, setShowNewStructure] = useState(false);
  const [form, setForm] = useState({});
  const [creating, setCreating] = useState(false);

  const isAdmin = ['admin', 'accounts', 'registrar'].includes(user.role);
  const isStaff = ['admin', 'accounts', 'registrar', 'faculty', 'hod'].includes(user.role);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/payroll/stats')];
      if (isAdmin) promises.push(api.get('/payroll/runs'), api.get('/payroll/structures'));
      else promises.push(Promise.resolve({ data: [] }), Promise.resolve({ data: [] }));
      if (isStaff) promises.push(api.get('/payroll/my-payslips'));
      else promises.push(Promise.resolve({ data: [] }));
      const [st, r, s, m] = await Promise.all(promises);
      setStats(st.data);
      setRuns(r.data);
      setStructures(s.data);
      setMySlips(m.data);
    } catch { /* silent */ }
  }

  async function openRun(run) {
    setSelectedRun(run);
    try {
      const r = await api.get(`/payroll/runs/${run.id}`);
      setRunDetail(r.data);
    } catch { /* silent */ }
  }

  async function handleCreateRun(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const r = await api.post('/payroll/runs', form);
      toast.success(`${r.data.message} (${r.data.employees} employees)`);
      setShowNewRun(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setCreating(false); }
  }

  async function handleStatusChange(runId, status) {
    try {
      await api.put(`/payroll/runs/${runId}/status`, { status });
      toast.success(`Payroll ${status}.`);
      loadAll();
      if (selectedRun?.id === runId) openRun({ id: runId });
    } catch { toast.error('Failed'); }
  }

  async function openSlip(runId, empId) {
    try {
      const r = await api.get(`/payroll/payslip/${runId}/${empId}`);
      setSlip(r.data);
    } catch { toast.error('Could not load pay slip'); }
  }

  async function handleSaveStructure(e) {
    e.preventDefault();
    try {
      await api.post('/payroll/structures', form);
      toast.success('Salary structure saved.');
      setShowNewStructure(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const tabs = isAdmin
    ? ['runs', 'my-slips', 'structures']
    : ['my-slips'];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Payroll & Pay Slips</h1>
          <p className="text-sm text-gray-500 mt-1">Monthly salary processing with PF, ESI, PT & TDS</p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <>
              <button onClick={() => { setShowNewStructure(true); setForm({}); }} className="border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50 flex items-center gap-1"><Settings size={14}/> Structures</button>
              <button onClick={() => { setShowNewRun(true); setForm({ run_month: new Date().getMonth() + 1, run_year: new Date().getFullYear() }); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"><Plus size={16}/> Run Payroll</button>
            </>
          )}
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Payroll Employees', value: stats.totalEmployees, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Total Runs', value: stats.totalRuns, color: 'text-purple-600', bg: 'bg-purple-50' },
            { label: 'Last Gross Payroll', value: stats.latestRun ? fmt(stats.latestRun.total_gross) : '—', color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Last Net Payroll', value: stats.latestRun ? fmt(stats.latestRun.total_net) : '—', color: 'text-orange-600', bg: 'bg-orange-50' },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className={`${bg} rounded-xl p-4`}>
              <p className="text-xs text-gray-500">{label}</p>
              <p className={`text-xl font-bold ${color} mt-1`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'runs' ? 'Payroll Runs' : t === 'my-slips' ? 'My Pay Slips' : 'Salary Structures'}
          </button>
        ))}
      </div>

      {/* Payroll Runs */}
      {tab === 'runs' && isAdmin && (
        <div className="flex gap-4">
          <div className="w-72 space-y-2">
            {runs.length === 0 ? (
              <div className="bg-white rounded-xl border p-6 text-center text-gray-400 text-sm">No payroll runs yet.</div>
            ) : runs.map(r => (
              <div key={r.id} onClick={() => openRun(r)}
                className={`bg-white rounded-xl border p-4 cursor-pointer hover:border-blue-300 transition-colors ${selectedRun?.id === r.id ? 'border-blue-500 shadow-sm' : ''}`}>
                <div className="flex justify-between items-start">
                  <p className="font-semibold text-gray-800">{MONTHS[r.run_month - 1]} {r.run_year}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[r.status]}`}>{r.status}</span>
                </div>
                <p className="text-sm text-green-600 font-medium mt-1">{fmt(r.total_net)} net</p>
                <p className="text-xs text-gray-400">{r.total_employees} employees</p>
              </div>
            ))}
          </div>

          <div className="flex-1 bg-white rounded-xl border shadow-sm">
            {!runDetail ? (
              <div className="h-full flex items-center justify-center text-gray-300">
                <div className="text-center"><DollarSign size={48} className="mx-auto mb-3 opacity-30"/><p>Select a payroll run</p></div>
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold">{MONTHS[runDetail.run.run_month - 1]} {runDetail.run.run_year} Payroll</h2>
                    <p className="text-sm text-gray-500">{runDetail.run.total_employees} employees · Processed by {runDetail.run.processed_by_name || 'System'}</p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${STATUS_COLORS[runDetail.run.status]}`}>{runDetail.run.status}</span>
                    {runDetail.run.status === 'processed' && (
                      <button onClick={() => handleStatusChange(runDetail.run.id, 'approved')} className="bg-purple-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-purple-700">Approve</button>
                    )}
                    {runDetail.run.status === 'approved' && (
                      <button onClick={() => handleStatusChange(runDetail.run.id, 'paid')} className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700">Mark Paid</button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[['Gross Payroll', fmt(runDetail.run.total_gross), 'text-blue-600'], ['Total Deductions', fmt(runDetail.run.total_deductions), 'text-red-500'], ['Net Payroll', fmt(runDetail.run.total_net), 'text-green-600']].map(([l, v, c]) => (
                    <div key={l} className="bg-gray-50 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-500">{l}</p>
                      <p className={`text-lg font-bold ${c}`}>{v}</p>
                    </div>
                  ))}
                </div>
                <div className="overflow-auto max-h-80">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">Employee</th>
                        <th className="px-3 py-2 text-right">Basic</th>
                        <th className="px-3 py-2 text-right">Gross</th>
                        <th className="px-3 py-2 text-right">Deductions</th>
                        <th className="px-3 py-2 text-right">Net</th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {runDetail.entries.map(e => (
                        <tr key={e.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2">
                            <p className="font-medium">{e.employee_name}</p>
                            <p className="text-xs text-gray-400">{e.designation || e.department || '—'}</p>
                          </td>
                          <td className="px-3 py-2 text-right">{fmt(e.basic)}</td>
                          <td className="px-3 py-2 text-right">{fmt(e.gross_salary)}</td>
                          <td className="px-3 py-2 text-right text-red-500">-{fmt(e.total_deductions)}</td>
                          <td className="px-3 py-2 text-right font-bold text-green-600">{fmt(e.net_salary)}</td>
                          <td className="px-3 py-2">
                            <button onClick={() => openSlip(runDetail.run.id, e.employee_id)} className="text-blue-500 hover:text-blue-700 text-xs underline flex items-center gap-1"><FileText size={12}/> Slip</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* My Pay Slips */}
      {tab === 'my-slips' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Month</th>
                <th className="px-4 py-3 text-right">Gross</th>
                <th className="px-4 py-3 text-right">Deductions</th>
                <th className="px-4 py-3 text-right">Net Pay</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {mySlips.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-gray-400">No pay slips available yet.</td></tr>
              ) : mySlips.map(s => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{MONTHS[s.run_month - 1]} {s.run_year}</td>
                  <td className="px-4 py-3 text-right">{fmt(s.gross_salary)}</td>
                  <td className="px-4 py-3 text-right text-red-500">-{fmt(s.total_deductions)}</td>
                  <td className="px-4 py-3 text-right font-bold text-green-600">{fmt(s.net_salary)}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[s.run_status]}`}>{s.run_status}</span></td>
                  <td className="px-4 py-3"><button onClick={() => openSlip(s.run_id, user.id)} className="text-blue-500 hover:underline text-xs flex items-center gap-1"><Printer size={12}/> View Slip</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Salary Structures */}
      {tab === 'structures' && isAdmin && (
        <div>
          <div className="flex justify-end mb-3">
            <button onClick={() => { setShowNewStructure(true); setForm({}); }} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-blue-700 flex items-center gap-1"><Plus size={14}/> Add Structure</button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Designation</th>
                  <th className="px-4 py-3 text-right">Basic</th>
                  <th className="px-4 py-3 text-right">HRA%</th>
                  <th className="px-4 py-3 text-right">DA</th>
                  <th className="px-4 py-3 text-right">TA</th>
                  <th className="px-4 py-3 text-right">Medical</th>
                  <th className="px-4 py-3 text-right">Special</th>
                  <th className="px-4 py-3 text-right">Est. Gross</th>
                  <th className="px-4 py-3 text-left">PF/ESI</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {structures.map(s => {
                  const hra = Math.round(s.basic * s.hra_pct / 100);
                  const gross = s.basic + hra + s.da + s.ta + s.medical_allowance + s.special_allowance;
                  return (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{s.designation}</td>
                      <td className="px-4 py-3 text-right">{fmt(s.basic)}</td>
                      <td className="px-4 py-3 text-right">{s.hra_pct}%</td>
                      <td className="px-4 py-3 text-right">{fmt(s.da)}</td>
                      <td className="px-4 py-3 text-right">{fmt(s.ta)}</td>
                      <td className="px-4 py-3 text-right">{fmt(s.medical_allowance)}</td>
                      <td className="px-4 py-3 text-right">{fmt(s.special_allowance)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-700">{fmt(gross)}</td>
                      <td className="px-4 py-3 text-xs">
                        {s.pf_applicable ? <span className="bg-blue-100 text-blue-700 px-1.5 rounded mr-1">PF</span> : null}
                        {s.esi_applicable ? <span className="bg-green-100 text-green-700 px-1.5 rounded">ESI</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pay Slip Modal */}
      {slip && <PaySlip slip={slip} onClose={() => setSlip(null)} />}

      {/* New Run Modal */}
      {showNewRun && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreateRun} className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Run Monthly Payroll</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Month</label>
                <select value={form.run_month || ''} onChange={e => setForm(f => ({ ...f, run_month: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                  {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Year</label>
                <input type="number" value={form.run_year || ''} onChange={e => setForm(f => ({ ...f, run_year: e.target.value }))} required min="2020" max="2030" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Notes</label>
              <input value={form.notes || ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes" className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <p className="text-xs text-gray-400">Salary structures will be applied automatically to all active faculty & staff.</p>
            <div className="flex gap-3">
              <button type="submit" disabled={creating} className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-60">{creating ? 'Processing…' : 'Run Payroll'}</button>
              <button type="button" onClick={() => setShowNewRun(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* New Structure Modal */}
      {showNewStructure && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleSaveStructure} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Add Salary Structure</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Designation *</label>
              <input value={form.designation || ''} onChange={e => setForm(f => ({ ...f, designation: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[['basic','Basic (₹)'],['hra_pct','HRA %'],['da','DA (₹)'],['ta','TA (₹)'],['medical_allowance','Medical (₹)'],['special_allowance','Special (₹)']].map(([k, l]) => (
                <div key={k}>
                  <label className="block text-xs text-gray-500 mb-1">{l}</label>
                  <input type="number" min="0" value={form[k] || ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
              ))}
            </div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input type="checkbox" checked={!!form.pf_applicable} onChange={e => setForm(f => ({ ...f, pf_applicable: e.target.checked }))} className="rounded" /> PF Applicable
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input type="checkbox" checked={!!form.esi_applicable} onChange={e => setForm(f => ({ ...f, esi_applicable: e.target.checked }))} className="rounded" /> ESI Applicable
              </label>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Save</button>
              <button type="button" onClick={() => setShowNewStructure(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
