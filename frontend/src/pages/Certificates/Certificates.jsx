import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { FileText, Download, X, CheckCircle, XCircle } from 'lucide-react';

const CERT_TYPES = {
  bonafide: 'Bonafide Certificate',
  noc: 'No Objection Certificate',
  transfer: 'Transfer Certificate',
  conduct: 'Conduct Certificate',
  study: 'Study Certificate',
  migration: 'Migration Certificate',
  provisional: 'Provisional Certificate',
  custom: 'Custom Certificate',
};

const STATUS_COLORS = {
  pending: 'px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700',
  approved: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  issued: 'px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700',
  rejected: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
};

export default function Certificates() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'registrar'].includes(user.role);
  const isStudent = user.role === 'student';

  const [tab, setTab] = useState(isStudent ? 'request' : 'all');
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/certificates')];
      if (isAdmin) promises.push(api.get('/certificates/stats'));
      const [r, s] = await Promise.all(promises);
      setRequests(r.data);
      if (s) setStats(s.data);
    } catch { /* silent */ }
  }

  async function handleApprove(id) {
    if (!confirm('Approve and issue this certificate?')) return;
    try {
      const r = await api.put(`/certificates/${id}/approve`);
      toast.success(`Certificate issued: ${r.data.cert_number}`);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this request?')) return;
    try {
      await api.delete(`/certificates/${id}`);
      toast.success('Request deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myRequests = isStudent ? requests : [];

  const tabs = [
    ...(isStudent ? [['request', 'Request Certificate'], ['my', 'My Requests']] : []),
    ...(isAdmin ? [['all', 'All Requests'], ['manage', 'Manage']] : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Certificate Requests</h1>
        <p className="text-gray-500 text-sm mt-1">Request, track and issue official certificates</p>
      </div>

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {tab === 'request' && isStudent && (
        <RequestForm onSubmitted={() => { loadAll(); setTab('my'); }} />
      )}

      {tab === 'my' && isStudent && (
        <div className="space-y-3">
          {myRequests.length === 0 ? (
            <div className="card text-center py-16 text-gray-400">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No certificate requests yet.</p>
              <button className="btn-primary mt-4" onClick={() => setTab('request')}>Request a Certificate</button>
            </div>
          ) : myRequests.map(r => (
            <div key={r.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold">{CERT_TYPES[r.cert_type] || r.cert_type}</p>
                  <p className="text-sm text-gray-500 mt-0.5">{r.purpose}</p>
                  {r.cert_number && (
                    <p className="text-xs text-blue-700 font-mono mt-1">Cert No: {r.cert_number}</p>
                  )}
                  {r.remarks && (
                    <p className="text-xs text-red-600 mt-1">Remarks: {r.remarks}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className={STATUS_COLORS[r.status]}>{r.status}</span>
                  {r.status === 'issued' && (
                    <button className="text-xs text-blue-600 font-medium flex items-center gap-1 hover:underline">
                      <Download className="w-3 h-3" /> Download
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-3 mt-3 pt-3 border-t border-gray-100 text-xs text-gray-400">
                <span>Requested: {new Date(r.created_at).toLocaleDateString()}</span>
                {r.issued_at && <span className="text-green-600">Issued: {new Date(r.issued_at).toLocaleDateString()}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'all' && isAdmin && (
        <div className="card overflow-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Purpose</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Cert Number</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Date</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {requests.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-400">No requests found.</td></tr>
              ) : requests.map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium">{r.student_name}</td>
                  <td className="px-4 py-3 text-sm">{CERT_TYPES[r.cert_type] || r.cert_type}</td>
                  <td className="px-4 py-3 text-sm max-w-xs truncate text-gray-600">{r.purpose}</td>
                  <td className="px-4 py-3 text-xs font-mono text-blue-700">{r.cert_number || '—'}</td>
                  <td className="px-4 py-3"><span className={STATUS_COLORS[r.status]}>{r.status}</span></td>
                  <td className="px-4 py-3 text-sm text-gray-500">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {r.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(r.id)}
                            className="text-xs text-green-600 font-medium hover:underline flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Approve
                          </button>
                          <button onClick={() => setRejectModal(r)}
                            className="text-xs text-red-600 font-medium hover:underline flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> Reject
                          </button>
                        </>
                      )}
                      <button onClick={() => handleDelete(r.id)}
                        className="text-xs text-gray-400 font-medium hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'manage' && isAdmin && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card"><p className="text-gray-500 text-sm">Total Requests</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
            <div className="card"><p className="text-gray-500 text-sm">Pending</p><p className="text-3xl font-bold text-yellow-600">{stats.pending}</p></div>
            <div className="card"><p className="text-gray-500 text-sm">Issued</p><p className="text-3xl font-bold text-green-600">{stats.issued}</p></div>
            <div className="card"><p className="text-gray-500 text-sm">Cert Types</p><p className="text-3xl font-bold text-purple-600">{stats.byType?.length || 0}</p></div>
          </div>
          {stats.byType?.length > 0 && (
            <div className="card">
              <h3 className="font-semibold mb-4">Requests by Certificate Type</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {stats.byType.map(t => (
                  <div key={t.cert_type} className="bg-gray-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-gray-500">{CERT_TYPES[t.cert_type] || t.cert_type}</p>
                    <p className="text-2xl font-bold text-msrim-blue mt-1">{t.cnt}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {rejectModal && (
        <RejectModal req={rejectModal} onClose={() => { setRejectModal(null); loadAll(); }} />
      )}
    </div>
  );
}

function RequestForm({ onSubmitted }) {
  const [form, setForm] = useState({ cert_type: 'bonafide', purpose: '', address: '' });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/certificates', form);
      toast.success('Certificate request submitted successfully.');
      setForm({ cert_type: 'bonafide', purpose: '', address: '' });
      onSubmitted();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to submit'); }
    finally { setLoading(false); }
  }

  return (
    <div className="card max-w-2xl">
      <h2 className="font-semibold text-lg mb-4">Request a Certificate</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Certificate Type *</label>
          <select required value={form.cert_type} onChange={e => set('cert_type', e.target.value)} className="input w-full">
            {Object.entries(CERT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Purpose *</label>
          <textarea required value={form.purpose} onChange={e => set('purpose', e.target.value)}
            className="input w-full" rows={3} placeholder="Why do you need this certificate? (e.g., bank loan, visa application)" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Mailing Address (if physical copy needed)</label>
          <textarea value={form.address} onChange={e => set('address', e.target.value)}
            className="input w-full" rows={2} placeholder="Your full postal address" />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Submitting…' : 'Submit Request'}
          </button>
        </div>
      </form>
    </div>
  );
}

function RejectModal({ req, onClose }) {
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/certificates/${req.id}/reject`, { remarks });
      toast.success('Request rejected.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-lg">Reject Certificate Request</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm">
            <p className="font-medium">{CERT_TYPES[req.cert_type]}</p>
            <p className="text-gray-500 text-xs mt-0.5">by {req.student_name}</p>
            <p className="text-gray-600 mt-1">{req.purpose}</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Reason for Rejection *</label>
            <textarea required value={remarks} onChange={e => setRemarks(e.target.value)}
              className="input w-full" rows={3} placeholder="Explain why this request is being rejected." />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary bg-red-600 hover:bg-red-700">
              {loading ? 'Rejecting…' : 'Reject Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
