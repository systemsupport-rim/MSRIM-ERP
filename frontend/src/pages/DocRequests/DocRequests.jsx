import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { FileArchive, X, ChevronRight } from 'lucide-react';

const DOC_TYPES = {
  marksheet: 'Marksheet',
  transcript: 'Transcript',
  provisional_cert: 'Provisional Certificate',
  migration_cert: 'Migration Certificate',
  bonafide: 'Bonafide Letter',
  character_cert: 'Character Certificate',
  experience_letter: 'Experience Letter',
  other: 'Other',
};

const STATUS_STEPS = ['pending', 'processing', 'ready', 'delivered'];

const STATUS_COLORS = {
  pending: 'px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700',
  processing: 'px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700',
  ready: 'px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700',
  delivered: 'px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700',
  rejected: 'px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700',
};

export default function DocRequests() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'registrar'].includes(user.role);
  const isStudent = user.role === 'student';

  const [tab, setTab] = useState(isStudent ? 'request' : 'all');
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/doc-requests')];
      if (isAdmin) promises.push(api.get('/doc-requests/stats'));
      const [r, s] = await Promise.all(promises);
      setRequests(r.data);
      if (s) setStats(s.data);
    } catch { /* silent */ }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this request?')) return;
    try {
      await api.delete(`/doc-requests/${id}`);
      toast.success('Request deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myRequests = isStudent ? requests : [];
  const filtered = filterStatus ? requests.filter(r => r.status === filterStatus) : requests;

  const tabs = [
    ...(isStudent ? [['request', 'Request Document'], ['my', 'My Requests']] : []),
    ...(isAdmin ? [['all', 'All Requests']] : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Document Requests Portal</h1>
        <p className="text-gray-500 text-sm mt-1">Request official documents and track their processing status</p>
      </div>

      {isAdmin && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Pending</p><p className="text-3xl font-bold text-yellow-600">{stats.pending}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Ready</p><p className="text-3xl font-bold text-green-600">{stats.ready}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Avg. Processing Days</p>
            <p className="text-3xl font-bold text-purple-600">{stats.avg_processing_days ?? '—'}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === k ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>{l}</button>
        ))}
      </div>

      {tab === 'request' && isStudent && (
        <RequestDocForm onSubmitted={() => { loadAll(); setTab('my'); }} />
      )}

      {tab === 'my' && isStudent && (
        <div className="space-y-4">
          {myRequests.length === 0 ? (
            <div className="card text-center py-16 text-gray-400">
              <FileArchive className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No document requests yet.</p>
              <button className="btn-primary mt-4" onClick={() => setTab('request')}>Request a Document</button>
            </div>
          ) : myRequests.map(r => (
            <div key={r.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold">{DOC_TYPES[r.doc_type] || r.doc_type}</p>
                  {r.description && <p className="text-sm text-gray-500 mt-0.5">{r.description}</p>}
                  {r.urgency === 'urgent' && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700">Urgent</span>
                  )}
                </div>
                <span className={STATUS_COLORS[r.status]}>{r.status}</span>
              </div>

              {/* Status tracker */}
              {r.status !== 'rejected' && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-1">
                    {STATUS_STEPS.map((step, i) => {
                      const stepIdx = STATUS_STEPS.indexOf(r.status);
                      const done = i <= stepIdx;
                      return (
                        <div key={step} className="flex items-center gap-1 flex-1">
                          <div className={`flex flex-col items-center flex-1 ${i > 0 ? '' : ''}`}>
                            {i > 0 && (
                              <div className={`h-0.5 w-full mb-1 ${done ? 'bg-msrim-blue' : 'bg-gray-200'}`} />
                            )}
                            <div className={`w-3 h-3 rounded-full border-2 ${done ? 'bg-msrim-blue border-msrim-blue' : 'bg-white border-gray-300'}`} />
                            <p className={`text-xs mt-1 capitalize ${done ? 'text-msrim-blue font-medium' : 'text-gray-400'}`}>{step}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {r.remarks && (
                <p className={`text-xs mt-2 ${r.status === 'rejected' ? 'text-red-600' : 'text-gray-500'}`}>
                  Note: {r.remarks}
                </p>
              )}
              <div className="flex gap-3 mt-3 pt-3 border-t border-gray-100 text-xs text-gray-400">
                <span>Requested: {new Date(r.requested_at).toLocaleDateString()}</span>
                {r.estimated_days && r.status !== 'delivered' && r.status !== 'rejected' && (
                  <span>Est. {r.estimated_days} working days</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'all' && isAdmin && (
        <div className="space-y-4">
          <div className="flex gap-3 items-center">
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="input">
              <option value="">All Statuses</option>
              {['pending','processing','ready','delivered','rejected'].map(s => (
                <option key={s} value={s} className="capitalize">{s}</option>
              ))}
            </select>
            <span className="text-sm text-gray-500">{filtered.length} request(s)</span>
          </div>
          <div className="card overflow-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Doc Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Urgency</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Est. Days</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Requested</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-12 text-gray-400">No requests found.</td></tr>
                ) : filtered.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium">{r.student_name}</td>
                    <td className="px-4 py-3 text-sm">{DOC_TYPES[r.doc_type] || r.doc_type}</td>
                    <td className="px-4 py-3">
                      <span className={r.urgency === 'urgent'
                        ? 'px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700'
                        : 'px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600'}>
                        {r.urgency}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{r.estimated_days}d</td>
                    <td className="px-4 py-3"><span className={STATUS_COLORS[r.status]}>{r.status}</span></td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(r.requested_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => setStatusModal(r)}
                          className="text-xs text-msrim-blue font-medium hover:underline">Update</button>
                        <button onClick={() => handleDelete(r.id)}
                          className="text-xs text-red-600 font-medium hover:underline">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {statusModal && (
        <StatusModal req={statusModal} onClose={() => { setStatusModal(null); loadAll(); }} />
      )}
    </div>
  );
}

function RequestDocForm({ onSubmitted }) {
  const [form, setForm] = useState({ doc_type: 'marksheet', description: '', urgency: 'normal' });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/doc-requests', form);
      toast.success('Document request submitted successfully.');
      setForm({ doc_type: 'marksheet', description: '', urgency: 'normal' });
      onSubmitted();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to submit'); }
    finally { setLoading(false); }
  }

  return (
    <div className="card max-w-2xl">
      <h2 className="font-semibold text-lg mb-4">Request a Document</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Document Type *</label>
            <select required value={form.doc_type} onChange={e => set('doc_type', e.target.value)} className="input w-full">
              {Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Urgency</label>
            <select value={form.urgency} onChange={e => set('urgency', e.target.value)} className="input w-full">
              <option value="normal">Normal (3 working days)</option>
              <option value="urgent">Urgent (1 working day)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Additional Details</label>
          <textarea value={form.description} onChange={e => set('description', e.target.value)}
            className="input w-full" rows={3}
            placeholder="Any specific requirements, semester, year, purpose etc." />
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

function StatusModal({ req, onClose }) {
  const [form, setForm] = useState({
    status: req.status,
    remarks: req.remarks || '',
    estimated_days: req.estimated_days || 3,
  });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/doc-requests/${req.id}/status`, form);
      toast.success('Status updated.');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-bold text-lg">Update Request Status</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-3 text-sm">
            <p className="font-medium">{DOC_TYPES[req.doc_type] || req.doc_type}</p>
            <p className="text-gray-500 text-xs mt-0.5">Requested by {req.student_name}</p>
            {req.description && <p className="text-gray-600 mt-1">{req.description}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Status *</label>
              <select required value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="input w-full">
                {['pending','processing','ready','delivered','rejected'].map(s => (
                  <option key={s} value={s} className="capitalize">{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Est. Working Days</label>
              <input type="number" min="1" value={form.estimated_days}
                onChange={e => setForm(f => ({ ...f, estimated_days: parseInt(e.target.value) }))}
                className="input w-full" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Remarks / Notes</label>
            <textarea value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
              className="input w-full" rows={3}
              placeholder="Any notes for the student about their request." />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
