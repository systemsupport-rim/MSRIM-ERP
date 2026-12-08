import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Scale, Lock, CheckCircle, AlertTriangle, Info } from 'lucide-react';

const STATUS_COLORS = {
  received:      'bg-gray-100 text-gray-600',
  acknowledged:  'bg-blue-100 text-blue-700',
  under_inquiry: 'bg-yellow-100 text-yellow-700',
  resolved:      'bg-green-100 text-green-700',
  closed:        'bg-gray-100 text-gray-500',
};

const STATUS_LABELS = {
  received:      'Received',
  acknowledged:  'Acknowledged',
  under_inquiry: 'Under Inquiry',
  resolved:      'Resolved',
  closed:        'Closed',
};

const RESPONDENT_ROLES = ['faculty', 'staff', 'student', 'visitor', 'other'];
const STATUSES = ['received', 'acknowledged', 'under_inquiry', 'resolved', 'closed'];

export default function ICC() {
  const { user } = useAuth();
  const canManage = ['admin', 'hod', 'registrar'].includes(user.role);

  const [tab, setTab] = useState('file');
  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState(null);
  const [staff, setStaff] = useState([]);
  const [updateModal, setUpdateModal] = useState(null);
  const [form, setForm] = useState({
    is_anonymous: false, complainant_name: '', respondent_name: '',
    respondent_role: 'faculty', incident_date: '', incident_location: '',
    description: '', evidence_description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const promises = [api.get('/icc')];
      if (canManage) {
        promises.push(api.get('/icc/stats'));
        promises.push(api.get('/grievances/assignable-staff'));
      }
      const [cRes, sRes, stRes] = await Promise.all(promises);
      setComplaints(cRes.data);
      if (sRes) setStats(sRes.data);
      if (stRes) setStaff(stRes.data);
    } catch { /* silent */ }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.respondent_name.trim() || !form.description.trim()) {
      return toast.error('Please fill in the respondent name and description.');
    }
    setSubmitting(true);
    try {
      await api.post('/icc', form);
      toast.success('Your complaint has been filed with the ICC.');
      setForm({ is_anonymous: false, complainant_name: '', respondent_name: '', respondent_role: 'faculty', incident_date: '', incident_location: '', description: '', evidence_description: '' });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Submission failed. Please try again.');
    } finally { setSubmitting(false); }
  }

  async function handleAcknowledge(id) {
    try {
      await api.put(`/icc/${id}/acknowledge`);
      toast.success('Complaint acknowledged.');
      loadData();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed.'); }
  }

  async function handleUpdateStatus(e) {
    e.preventDefault();
    try {
      await api.put(`/icc/${updateModal.id}/status`, {
        status: updateModal.status,
        committee_remarks: updateModal.committee_remarks,
        action_taken: updateModal.action_taken,
        assigned_to: updateModal.assigned_to || null,
      });
      toast.success('Complaint updated.');
      setUpdateModal(null);
      loadData();
    } catch (err) { toast.error(err.response?.data?.error || 'Update failed.'); }
  }

  async function handleDelete(id) {
    if (!confirm('Permanently delete this complaint record?')) return;
    try {
      await api.delete(`/icc/${id}`);
      toast.success('Record deleted.');
      loadData();
    } catch (err) { toast.error(err.response?.data?.error || 'Delete failed.'); }
  }

  const myComplaints = canManage ? [] : complaints;

  const tabs = [
    { key: 'file', label: 'File Complaint' },
    { key: 'my', label: 'My Complaints' },
    ...(canManage ? [{ key: 'all', label: 'All Complaints' }] : []),
    { key: 'about', label: 'About ICC' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="p-2 bg-purple-50 rounded-lg mt-1">
          <Scale className="w-6 h-6 text-purple-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Internal Complaints Committee (ICC)</h1>
          <p className="text-gray-500 text-sm mt-0.5">Prevention of Sexual Harassment at Workplace (POSH Act, 2013)</p>
        </div>
      </div>

      {/* Stats — admin/hod/registrar */}
      {canManage && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Filed</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Pending Acknowledgement</p><p className="text-3xl font-bold text-gray-600">{stats.pending_acknowledgement}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Under Inquiry</p><p className="text-3xl font-bold text-yellow-600">{stats.under_inquiry}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Resolved</p><p className="text-3xl font-bold text-green-600">{stats.resolved}</p></div>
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

      {/* File Complaint Tab */}
      {tab === 'file' && (
        <div className="max-w-2xl">
          {/* Notice */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-6 flex gap-3">
            <Lock className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-purple-800">Strictly Confidential — POSH Act 2013</p>
              <p className="text-sm text-purple-700 mt-1">Complaints are handled by the Internal Complaints Committee. All proceedings are strictly confidential under the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="card space-y-5">
            <h2 className="font-semibold text-lg text-gray-800">File a Complaint</h2>

            {/* Anonymous toggle */}
            <label className="flex items-center gap-3 cursor-pointer p-3 border rounded-lg hover:bg-gray-50">
              <input type="checkbox" checked={form.is_anonymous}
                onChange={e => setForm(f => ({ ...f, is_anonymous: e.target.checked }))}
                className="w-4 h-4 rounded" />
              <div>
                <p className="text-sm font-medium text-gray-800">File Anonymously</p>
                <p className="text-xs text-gray-500">Your name and identity will not be recorded.</p>
              </div>
            </label>

            {!form.is_anonymous && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Your Name (optional)</label>
                <input className="input" placeholder="Leave blank to use your profile name"
                  value={form.complainant_name} onChange={e => setForm(f => ({ ...f, complainant_name: e.target.value }))} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Respondent Name <span className="text-red-500">*</span></label>
                <input className="input" required placeholder="Name of the person you are reporting"
                  value={form.respondent_name} onChange={e => setForm(f => ({ ...f, respondent_name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Respondent Role <span className="text-red-500">*</span></label>
                <select className="input" value={form.respondent_role}
                  onChange={e => setForm(f => ({ ...f, respondent_role: e.target.value }))}>
                  {RESPONDENT_ROLES.map(r => <option key={r} value={r} className="capitalize">{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date of Incident</label>
                <input type="date" className="input" value={form.incident_date}
                  onChange={e => setForm(f => ({ ...f, incident_date: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input className="input" placeholder="e.g. Faculty cabin, Corridor"
                  value={form.incident_location} onChange={e => setForm(f => ({ ...f, incident_location: e.target.value }))} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description of Incident <span className="text-red-500">*</span></label>
              <textarea className="input" rows={5} required
                placeholder="Please describe what happened in your own words. All information is kept strictly confidential."
                value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Evidence / Supporting Information (optional)</label>
              <textarea className="input" rows={2}
                placeholder="Describe any emails, messages, witnesses, or other evidence you have"
                value={form.evidence_description} onChange={e => setForm(f => ({ ...f, evidence_description: e.target.value }))} />
            </div>

            <div className="pt-2">
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Submitting...' : 'Submit to ICC'}
              </button>
              <p className="text-xs text-gray-400 mt-2">Filing a false complaint is an offence. This form is protected and monitored.</p>
            </div>
          </form>
        </div>
      )}

      {/* My Complaints Tab */}
      {tab === 'my' && !canManage && (
        <div>
          <p className="text-sm text-gray-500 mb-4">Your filed complaints are listed below. Anonymous complaints are not trackable.</p>
          {myComplaints.length === 0 ? (
            <div className="card text-center py-10 text-gray-400">No complaints filed.</div>
          ) : (
            <div className="space-y-4">
              {myComplaints.map(c => (
                <div key={c.id} className="card">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className="text-xs text-gray-400">#{c.id}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[c.status] || STATUS_COLORS.received}`}>
                          {STATUS_LABELS[c.status] || c.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700"><span className="font-medium">Respondent:</span> {c.respondent_name} ({c.respondent_role})</p>
                      {c.incident_date && <p className="text-sm text-gray-600"><span className="font-medium">Date:</span> {c.incident_date}</p>}
                      <p className="text-sm text-gray-700 mt-2 line-clamp-3">{c.description}</p>
                      {c.committee_remarks && (
                        <div className="mt-3 p-3 bg-blue-50 rounded text-sm">
                          <span className="font-medium text-blue-800">Committee Remarks: </span>
                          <span className="text-blue-700">{c.committee_remarks}</span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 whitespace-nowrap">{new Date(c.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* My Complaints for admin — show all as list */}
      {tab === 'my' && canManage && (
        <div className="card text-center py-10 text-gray-400">Use the "All Complaints" tab to manage ICC complaints.</div>
      )}

      {/* All Complaints Tab — admin/hod/registrar */}
      {tab === 'all' && canManage && (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">ID</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Complainant</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Respondent</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Assigned</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {complaints.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">No complaints on record.</td></tr>
              ) : complaints.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-500">#{c.id}</td>
                  <td className="px-4 py-3 text-gray-600">{c.incident_date || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3">
                    {c.is_anonymous
                      ? <span className="inline-flex items-center gap-1 text-gray-400 italic text-xs"><Lock className="w-3 h-3" />Anonymous</span>
                      : <span className="text-gray-700">{c.complainant_name || `User #${c.complainant_id}`}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-gray-800">{c.respondent_name}</div>
                    <div className="text-xs text-gray-500 capitalize">{c.respondent_role}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[c.status] || STATUS_COLORS.received}`}>
                      {STATUS_LABELS[c.status] || c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{c.assigned_to_name || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 flex-wrap">
                      {c.status === 'received' && (
                        <button onClick={() => handleAcknowledge(c.id)} className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 border border-blue-200 rounded">Acknowledge</button>
                      )}
                      <button onClick={() => setUpdateModal({ ...c, status: c.status, committee_remarks: c.committee_remarks || '', action_taken: c.action_taken || '', assigned_to: c.assigned_to || '' })}
                        className="btn-secondary text-xs py-1 px-2">Update</button>
                      {user.role === 'admin' && (
                        <button onClick={() => handleDelete(c.id)} className="text-xs text-red-600 hover:text-red-800 px-2 py-1">Delete</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* About ICC Tab */}
      {tab === 'about' && (
        <div className="max-w-2xl space-y-6">
          <div className="card">
            <h2 className="font-semibold text-lg text-gray-800 mb-3">About the POSH Act, 2013</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              The Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 (POSH Act) mandates that every organization with 10 or more employees must constitute an Internal Complaints Committee (ICC). The Act aims to provide protection against sexual harassment of women at workplace and for the prevention and redressal of complaints of sexual harassment.
            </p>
          </div>

          <div className="card">
            <h2 className="font-semibold text-lg text-gray-800 mb-3">What Constitutes Sexual Harassment?</h2>
            <ul className="space-y-2 text-sm text-gray-600">
              {[
                'Physical contact and advances',
                'A demand or request for sexual favours',
                'Making sexually coloured remarks',
                'Showing pornography',
                'Any other unwelcome physical, verbal or non-verbal conduct of sexual nature',
              ].map((item, i) => (
                <li key={i} className="flex gap-2"><AlertTriangle className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" /><span>{item}</span></li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h2 className="font-semibold text-lg text-gray-800 mb-3 flex items-center gap-2"><Info className="w-5 h-5 text-blue-500" />ICC Members</h2>
            <div className="text-sm text-gray-600 space-y-2">
              <p>The ICC is constituted as per the POSH Act and includes:</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>A Presiding Officer (senior woman faculty)</li>
                <li>At least two members from faculty / non-teaching staff</li>
                <li>One member from an NGO/association committed to women's causes</li>
              </ul>
              <p className="mt-3 p-3 bg-blue-50 rounded text-blue-700">ICC Members details are available from the HR Department. Please contact the Registrar's Office for the current composition.</p>
            </div>
          </div>

          <div className="card">
            <h2 className="font-semibold text-lg text-gray-800 mb-3">Legal Provisions & Timelines</h2>
            <div className="space-y-3 text-sm text-gray-600">
              <div className="flex gap-3 p-3 bg-gray-50 rounded">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                <div><span className="font-medium">Inquiry completion:</span> Within 90 days of receiving the complaint.</div>
              </div>
              <div className="flex gap-3 p-3 bg-gray-50 rounded">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                <div><span className="font-medium">Confidentiality:</span> Identity of complainant and respondent are protected throughout.</div>
              </div>
              <div className="flex gap-3 p-3 bg-gray-50 rounded">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                <div><span className="font-medium">Conciliation:</span> The complainant may request conciliation before initiating inquiry.</div>
              </div>
              <div className="flex gap-3 p-3 bg-gray-50 rounded">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                <div><span className="font-medium">Protection from retaliation:</span> No adverse action shall be taken against the complainant for filing a complaint.</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Update Status Modal */}
      {updateModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleUpdateStatus} className="bg-white rounded-xl shadow-xl w-full max-w-lg space-y-4 p-6">
            <h2 className="font-semibold text-lg text-gray-800">Update Complaint #{updateModal.id}</h2>
            <p className="text-sm text-gray-500">Respondent: <span className="font-medium text-gray-700">{updateModal.respondent_name}</span></p>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select className="input" value={updateModal.status}
                onChange={e => setUpdateModal(m => ({ ...m, status: e.target.value }))}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Assign To</label>
              <select className="input" value={updateModal.assigned_to || ''}
                onChange={e => setUpdateModal(m => ({ ...m, assigned_to: e.target.value }))}>
                <option value="">— Unassigned —</option>
                {staff.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Committee Remarks (internal)</label>
              <textarea className="input" rows={3} value={updateModal.committee_remarks}
                onChange={e => setUpdateModal(m => ({ ...m, committee_remarks: e.target.value }))} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Action Taken</label>
              <textarea className="input" rows={2} value={updateModal.action_taken}
                onChange={e => setUpdateModal(m => ({ ...m, action_taken: e.target.value }))} />
            </div>

            <div className="flex gap-3 justify-end pt-2">
              <button type="button" onClick={() => setUpdateModal(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
