import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { CreditCard, Download, Printer, AlertTriangle, X, Users, Zap } from 'lucide-react';

const STATUS_COLORS = {
  active: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  lost: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
  expired: 'px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
  cancelled: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
};

export default function IDCards() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'registrar'].includes(user.role);
  const isStudent = user.role === 'student';

  const [tab, setTab] = useState(isStudent ? 'my-card' : 'all');
  const [cards, setCards] = useState([]);
  const [myCard, setMyCard] = useState(null);
  const [stats, setStats] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      if (isAdmin) {
        const [c, s] = await Promise.all([api.get('/id-cards'), api.get('/id-cards/stats')]);
        setCards(c.data);
        setStats(s.data);
      } else {
        const r = await api.get('/id-cards/my').catch(() => ({ data: null }));
        setMyCard(r.data);
      }
    } catch { /* silent */ }
  }

  async function handleGenerateBulk() {
    if (!confirm('Generate ID cards for all students without cards?')) return;
    setGenerating(true);
    try {
      const r = await api.post('/id-cards/generate-bulk');
      toast.success(r.data.message);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setGenerating(false); }
  }

  async function handleGenerate(studentId) {
    try {
      const r = await api.post(`/id-cards/generate/${studentId}`);
      toast.success(r.data.message);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleReportLost() {
    if (!myCard) return;
    if (!confirm('Report your ID card as lost? You will need to request a new one from the admin.')) return;
    try {
      await api.put(`/id-cards/${myCard.id}/status`, { status: 'lost' });
      toast.success('Card reported as lost. Please contact the admin for a replacement.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const tabs = [
    ...(isStudent ? [['my-card', 'My ID Card']] : []),
    ...(isAdmin ? [['all', 'All Cards'], ['stats', 'Stats']] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Student ID Cards</h1>
          <p className="text-gray-500 text-sm mt-1">Digital ID card management and issuance</p>
        </div>
        {isAdmin && (
          <button onClick={handleGenerateBulk} disabled={generating}
            className="btn-primary flex items-center gap-2">
            <Zap className="w-4 h-4" />
            {generating ? 'Generating…' : 'Generate Bulk'}
          </button>
        )}
      </div>

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {tab === 'my-card' && isStudent && (
        <div className="max-w-sm">
          {!myCard ? (
            <div className="card text-center py-16 text-gray-400">
              <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No ID Card Issued</p>
              <p className="text-sm mt-1">Your ID card has not been issued yet. Please contact the admin.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <DigitalIDCard card={myCard} />
              <div className="flex gap-3">
                <button onClick={() => window.print()}
                  className="btn-secondary flex items-center gap-2 flex-1 justify-center">
                  <Printer className="w-4 h-4" /> Print Card
                </button>
                <button
                  className="btn-secondary flex items-center gap-2 flex-1 justify-center">
                  <Download className="w-4 h-4" /> Download
                </button>
              </div>
              {myCard.status === 'active' && (
                <button onClick={handleReportLost}
                  className="w-full text-sm text-red-600 font-medium border border-red-200 rounded-lg py-2 hover:bg-red-50 flex items-center gap-2 justify-center">
                  <AlertTriangle className="w-4 h-4" /> Report as Lost
                </button>
              )}
              {myCard.status === 'lost' && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                  This card has been reported as lost. Please contact the registrar for a replacement.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'all' && isAdmin && (
        <div className="card overflow-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Roll No</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Program</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Card Number</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Issued</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Expiry</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {cards.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16">
                    <CreditCard className="w-10 h-10 mx-auto mb-2 text-gray-300" />
                    <p className="text-gray-400">No ID cards issued yet.</p>
                    <button className="btn-primary mt-3" onClick={handleGenerateBulk} disabled={generating}>
                      {generating ? 'Generating…' : 'Generate for All Students'}
                    </button>
                  </td>
                </tr>
              ) : cards.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium">{c.student_name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{c.roll_number || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{c.program || '—'}</td>
                  <td className="px-4 py-3 text-xs font-mono text-blue-700">{c.card_number}</td>
                  <td className="px-4 py-3 text-sm text-gray-500">{c.issued_date}</td>
                  <td className="px-4 py-3 text-sm text-gray-500">{c.expiry_date}</td>
                  <td className="px-4 py-3"><span className={STATUS_COLORS[c.status]}>{c.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => setStatusModal(c)}
                        className="text-xs text-msrim-blue font-medium hover:underline">Update</button>
                      <button onClick={() => handleGenerate(c.student_id)}
                        className="text-xs text-gray-500 font-medium hover:underline">Re-issue</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'stats' && isAdmin && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="card">
              <p className="text-gray-500 text-sm">Total Issued</p>
              <p className="text-3xl font-bold text-msrim-blue mt-1">{stats.total}</p>
            </div>
            <div className="card">
              <p className="text-gray-500 text-sm">Active Cards</p>
              <p className="text-3xl font-bold text-green-600 mt-1">{stats.active}</p>
            </div>
            <div className="card">
              <p className="text-gray-500 text-sm">Lost / Expired</p>
              <p className="text-3xl font-bold text-red-600 mt-1">{stats.issues}</p>
            </div>
          </div>
          <div className="card">
            <div className="flex items-center gap-3 mb-4">
              <Users className="w-5 h-5 text-msrim-blue" />
              <h3 className="font-semibold">Quick Actions</h3>
            </div>
            <div className="flex gap-3">
              <button onClick={handleGenerateBulk} disabled={generating} className="btn-primary flex items-center gap-2">
                <Zap className="w-4 h-4" />
                {generating ? 'Generating…' : 'Generate Cards for All Remaining Students'}
              </button>
            </div>
          </div>
        </div>
      )}

      {statusModal && (
        <StatusModal card={statusModal} onClose={() => { setStatusModal(null); loadAll(); }} />
      )}
    </div>
  );
}

function DigitalIDCard({ card }) {
  const isExpired = card.expiry_date && new Date(card.expiry_date) < new Date();
  return (
    <div className="rounded-2xl overflow-hidden shadow-xl" style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)' }}>
      {/* Header */}
      <div className="px-5 py-4 flex items-center gap-3 border-b border-white/20">
        <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shrink-0">
          <span className="text-blue-800 font-black text-sm">MS</span>
        </div>
        <div>
          <p className="text-white font-bold text-sm leading-tight">MS Ramaiah Institute</p>
          <p className="text-blue-200 text-xs">of Management · Bengaluru</p>
        </div>
        <div className="ml-auto">
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
            card.status === 'active' ? 'bg-green-400/20 text-green-300' :
            card.status === 'lost' ? 'bg-red-400/20 text-red-300' : 'bg-gray-400/20 text-gray-300'
          }`}>
            {card.status?.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-5 py-5 flex gap-4">
        {/* Avatar */}
        <div className="shrink-0">
          <div className="w-16 h-20 rounded-xl bg-white/20 border-2 border-white/40 flex items-center justify-center">
            <span className="text-white text-2xl font-bold">
              {(card.name || card.student_name || 'S').charAt(0).toUpperCase()}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-base leading-tight truncate">
            {card.name || card.student_name}
          </p>
          {card.roll_number && (
            <p className="text-blue-200 text-xs mt-1">Roll No: <span className="text-white font-medium">{card.roll_number}</span></p>
          )}
          {card.program && (
            <p className="text-blue-200 text-xs mt-0.5">Program: <span className="text-white font-medium">{card.program}</span></p>
          )}
          {card.department && (
            <p className="text-blue-200 text-xs mt-0.5">Dept: <span className="text-white font-medium">{card.department}</span></p>
          )}
          {card.batch_year && (
            <p className="text-blue-200 text-xs mt-0.5">Batch: <span className="text-white font-medium">{card.batch_year}</span></p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3 bg-black/20 flex items-center justify-between">
        <div>
          <p className="text-blue-300 text-xs">Valid</p>
          <p className="text-white text-xs font-semibold">
            {card.issued_date} — {card.expiry_date}
            {isExpired && <span className="text-red-300 ml-1">(EXPIRED)</span>}
          </p>
        </div>
        <div className="text-right">
          <p className="text-blue-300 text-xs">Card No</p>
          <p className="text-white text-xs font-mono font-bold">{card.card_number}</p>
        </div>
      </div>

      {/* QR placeholder */}
      <div className="px-5 py-3 flex items-center justify-between border-t border-white/10">
        <div className="w-12 h-12 bg-white/90 rounded-lg flex items-center justify-center">
          <div className="grid grid-cols-3 gap-0.5">
            {Array(9).fill(0).map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-sm ${Math.random() > 0.4 ? 'bg-gray-800' : 'bg-white'}`} />
            ))}
          </div>
        </div>
        <div className="text-right">
          <p className="text-blue-200 text-xs">Digital Campus ERP</p>
          <p className="text-white/60 text-xs">Scan to verify</p>
        </div>
      </div>
    </div>
  );
}

function StatusModal({ card, onClose }) {
  const [status, setStatus] = useState(card.status);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/id-cards/${card.id}/status`, { status });
      toast.success('Card status updated.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-lg">Update Card Status</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm">
            <p className="font-medium">{card.student_name}</p>
            <p className="text-gray-500 text-xs mt-0.5 font-mono">{card.card_number}</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">New Status *</label>
            <select required value={status} onChange={e => setStatus(e.target.value)} className="input w-full">
              {['active','lost','expired','cancelled'].map(s => (
                <option key={s} value={s} className="capitalize">{s}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Update Status'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
