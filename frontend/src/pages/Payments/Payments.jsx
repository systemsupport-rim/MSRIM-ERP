import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { CreditCard, CheckCircle, RefreshCw, Settings } from 'lucide-react';

const PURPOSES = ['Tuition Fee', 'Hostel Fee', 'Exam Fee', 'Library Fine', 'Event Fee', 'Other'];
const METHODS = [
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Debit / Credit Card' },
  { value: 'netbanking', label: 'Net Banking' },
  { value: 'online', label: 'Other Online' },
];
const METHOD_COLORS = { online: 'bg-blue-100 text-blue-700', upi: 'bg-purple-100 text-purple-700', card: 'bg-indigo-100 text-indigo-700', netbanking: 'bg-cyan-100 text-cyan-700', cash: 'bg-gray-100 text-gray-700' };
const STATUS_COLORS = { pending: 'bg-yellow-100 text-yellow-700', success: 'bg-green-100 text-green-700', failed: 'bg-red-100 text-red-700', refunded: 'bg-orange-100 text-orange-700' };

export default function Payments() {
  const { user } = useAuth();
  const canManage = ['admin', 'accounts', 'registrar'].includes(user.role);
  const [tab, setTab] = useState(canManage ? 'all' : 'pay');

  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Pay Now form state
  const [payForm, setPayForm] = useState({ purpose: 'Tuition Fee', amount: '', payment_method: 'upi' });
  const [payState, setPayState] = useState('idle'); // idle | processing | success | failed
  const [lastReceipt, setLastReceipt] = useState(null);

  useEffect(() => { fetchData(); }, [tab]);

  async function fetchData() {
    if (tab === 'pay') return;
    setLoading(true);
    try {
      const promises = [api.get('/payments')];
      if (canManage) promises.push(api.get('/payments/stats'));
      const [txns, s] = await Promise.all(promises);
      setTransactions(txns.data);
      if (s) setStats(s.data);
    } finally { setLoading(false); }
  }

  async function handlePay(e) {
    e.preventDefault();
    if (!payForm.amount || parseFloat(payForm.amount) <= 0) return toast.error('Enter a valid amount.');
    setPayState('processing');
    try {
      // Step 1: Initiate
      const initRes = await api.post('/payments/initiate', {
        amount: parseFloat(payForm.amount),
        purpose: payForm.purpose,
        payment_method: payForm.payment_method,
      });
      const { id, receipt_no } = initRes.data;

      // Step 2: Simulate processing delay
      await new Promise(r => setTimeout(r, 1500));

      // Step 3: Confirm (simulate success)
      const confirmRes = await api.post(`/payments/${id}/confirm`);
      setLastReceipt(confirmRes.data);
      setPayState('success');
      setPayForm({ purpose: 'Tuition Fee', amount: '', payment_method: 'upi' });
      toast.success(`Payment successful! Receipt: ${receipt_no}`);
    } catch (err) {
      setPayState('failed');
      toast.error(err.response?.data?.error || 'Payment failed');
    }
  }

  async function handleConfirm(id) {
    try { await api.post(`/payments/${id}/confirm`); toast.success('Payment confirmed'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleRefund(id) {
    if (!confirm('Process refund for this transaction?')) return;
    try { await api.post(`/payments/${id}/refund`); toast.success('Refund processed'); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  const myTxns = transactions.filter(t => !canManage || t.student_id === user.id);

  const tabs = [
    ...(canManage ? [] : [{ id: 'pay', label: 'Pay Now' }]),
    { id: 'history', label: 'My Transactions' },
    ...(canManage ? [{ id: 'all', label: 'All Transactions' }, { id: 'gateway', label: 'Gateway Settings' }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Online Payments</h1>
          <p className="text-gray-500 text-sm mt-1">Fee payment gateway — MSRIM Digital Campus</p>
        </div>
      </div>

      {/* Stats — admin only */}
      {canManage && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Transactions', value: stats.total },
            { label: 'Successful', value: stats.successful },
            { label: 'Amount Collected', value: `₹${Number(stats.totalCollected).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
            { label: 'Pending', value: stats.pending, yellow: true },
          ].map(s => (
            <div key={s.label} className="card">
              <p className="text-gray-500 text-sm">{s.label}</p>
              <p className={`text-3xl font-bold ${s.yellow && s.value > 0 ? 'text-yellow-600' : 'text-msrim-blue'}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* PAY NOW */}
      {tab === 'pay' && (
        <div className="max-w-md">
          {payState === 'processing' && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white rounded-xl p-10 shadow-xl text-center">
                <div className="w-14 h-14 border-4 border-msrim-blue border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-lg font-semibold text-gray-800">Processing Payment...</p>
                <p className="text-sm text-gray-500 mt-1">Please do not close this window</p>
              </div>
            </div>
          )}

          {payState === 'success' && lastReceipt ? (
            <div className="card text-center space-y-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="text-green-600" size={36} />
              </div>
              <h2 className="text-xl font-bold text-green-700">Payment Successful!</h2>
              <div className="bg-gray-50 rounded-lg p-4 text-left space-y-2">
                <div className="flex justify-between text-sm"><span className="text-gray-500">Receipt No</span><span className="font-semibold">{lastReceipt.receipt_no}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Purpose</span><span>{lastReceipt.purpose}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Amount</span><span className="font-bold text-green-700">₹{Number(lastReceipt.amount).toLocaleString('en-IN')}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Method</span><span>{lastReceipt.payment_method?.toUpperCase()}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Ref</span><span className="text-xs text-gray-400">{lastReceipt.gateway_ref}</span></div>
              </div>
              <button onClick={() => { setPayState('idle'); setLastReceipt(null); }} className="btn-primary w-full">
                Make Another Payment
              </button>
            </div>
          ) : payState === 'failed' ? (
            <div className="card text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <span className="text-red-600 text-3xl font-bold">✕</span>
              </div>
              <h2 className="text-xl font-bold text-red-600">Payment Failed</h2>
              <p className="text-gray-500 text-sm">Please try again or contact accounts.</p>
              <button onClick={() => setPayState('idle')} className="btn-primary w-full">Try Again</button>
            </div>
          ) : (
            <div className="card">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2"><CreditCard size={20} /> Make a Payment</h2>
              <form onSubmit={handlePay} className="space-y-4">
                <div>
                  <label className="text-xs text-gray-500 font-medium">Payment Purpose *</label>
                  <select className="input w-full mt-1" value={payForm.purpose} onChange={e => setPayForm({ ...payForm, purpose: e.target.value })}>
                    {PURPOSES.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium">Amount (₹) *</label>
                  <input className="input w-full mt-1" type="number" min="1" step="0.01" placeholder="0.00" value={payForm.amount} onChange={e => setPayForm({ ...payForm, amount: e.target.value })} required />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium">Payment Method *</label>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    {METHODS.map(m => (
                      <button key={m.value} type="button"
                        onClick={() => setPayForm({ ...payForm, payment_method: m.value })}
                        className={`py-2 px-3 rounded-lg border text-sm font-medium transition-all ${payForm.payment_method === m.value ? 'border-msrim-blue bg-blue-50 text-msrim-blue' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="submit" className="btn-primary w-full text-base py-3">
                  Pay ₹{payForm.amount ? Number(payForm.amount).toLocaleString('en-IN') : '0'} Now
                </button>
                <p className="text-xs text-center text-gray-400">Secured by MSRIM Digital Campus Payment Gateway (Test Mode)</p>
              </form>
            </div>
          )}
        </div>
      )}

      {/* HISTORY */}
      {tab === 'history' && (
        loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (
          <TxnTable rows={canManage ? myTxns : transactions} isAdmin={false} />
        )
      )}

      {/* ALL TRANSACTIONS (admin) */}
      {tab === 'all' && canManage && (
        loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (
          <TxnTable rows={transactions} isAdmin={true} onConfirm={handleConfirm} onRefund={handleRefund} />
        )
      )}

      {/* GATEWAY SETTINGS (admin) */}
      {tab === 'gateway' && canManage && (
        <div className="card max-w-xl space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><Settings size={20} /> Gateway Configuration</h2>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800 font-medium">
            Test Mode Active — No real transactions are processed
          </div>
          {[
            { label: 'Gateway Provider', value: 'Razorpay (Simulated)' },
            { label: 'Key ID', value: 'rzp_test_MSRIM2024XXXX' },
            { label: 'Mode', value: 'Test' },
            { label: 'Currency', value: 'INR' },
            { label: 'Webhook URL', value: '/api/payments/webhook' },
            { label: 'Success Redirect', value: '/payments?tab=history' },
            { label: 'Allowed Methods', value: 'UPI, Card, Net Banking' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between py-2 border-b border-gray-100 text-sm">
              <span className="text-gray-500 font-medium">{label}</span>
              <span className="text-gray-900 font-mono">{value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TxnTable({ rows, isAdmin, onConfirm, onRefund }) {
  const METHOD_COLORS = { online: 'bg-blue-100 text-blue-700', upi: 'bg-purple-100 text-purple-700', card: 'bg-indigo-100 text-indigo-700', netbanking: 'bg-cyan-100 text-cyan-700', cash: 'bg-gray-100 text-gray-700' };
  const STATUS_COLORS = { pending: 'bg-yellow-100 text-yellow-700', success: 'bg-green-100 text-green-700', failed: 'bg-red-100 text-red-700', refunded: 'bg-orange-100 text-orange-700' };

  return (
    <div className="card p-0 overflow-hidden">
      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            {['Receipt No', ...(isAdmin ? ['Student'] : []), 'Purpose', 'Amount', 'Method', 'Status', 'Date', ...(isAdmin ? ['Actions'] : [])].map(h => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.length === 0 && <tr><td colSpan={8} className="text-center py-8 text-gray-400">No transactions found.</td></tr>}
          {rows.map(t => (
            <tr key={t.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-mono text-xs text-gray-700">{t.receipt_no}</td>
              {isAdmin && <td className="px-4 py-3 text-sm font-medium">{t.student_name}</td>}
              <td className="px-4 py-3 text-sm">{t.purpose}</td>
              <td className="px-4 py-3 font-semibold">₹{Number(t.amount).toLocaleString('en-IN')}</td>
              <td className="px-4 py-3">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${METHOD_COLORS[t.payment_method] || 'bg-gray-100 text-gray-700'}`}>
                  {(t.payment_method || 'online').toUpperCase()}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[t.status] || 'bg-gray-100 text-gray-700'}`}>
                  {t.status}
                </span>
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">{new Date(t.created_at).toLocaleDateString('en-IN')}</td>
              {isAdmin && (
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    {t.status === 'pending' && (
                      <button onClick={() => onConfirm(t.id)} className="text-xs text-green-600 hover:text-green-800 font-medium">Confirm</button>
                    )}
                    {t.status === 'success' && (
                      <button onClick={() => onRefund(t.id)} className="text-xs text-orange-500 hover:text-orange-700 font-medium">Refund</button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
