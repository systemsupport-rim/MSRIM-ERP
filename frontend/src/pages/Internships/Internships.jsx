import { useState, useEffect, useRef } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Briefcase, Plus, FileText, Building2, Star, Printer } from 'lucide-react';

const STATUS_COLORS = {
  applied:'bg-blue-100 text-blue-700', shortlisted:'bg-yellow-100 text-yellow-700',
  confirmed:'bg-purple-100 text-purple-700', ongoing:'bg-green-100 text-green-700',
  completed:'bg-gray-100 text-gray-700', cancelled:'bg-red-100 text-red-700',
};
const TABS_ADMIN = ['postings','all','companies'];
const TABS_STUDENT = ['postings','my'];
const TABS_FACULTY = ['all'];

function CertificateModal({ intern, onClose }) {
  const ref = useRef();
  function print() {
    const w = window.open('','_blank');
    w.document.write(`<html><head><title>Internship Certificate</title><style>
      body{font-family:Georgia,serif;margin:40px;color:#111;text-align:center}
      .border-frame{border:4px double #003087;padding:40px;min-height:600px;display:flex;flex-direction:column;align-items:center;justify-content:center}
      .logo{font-size:22px;font-weight:bold;color:#003087;margin-bottom:4px}
      .sub{color:#555;font-size:13px;margin-bottom:30px}
      h2{font-size:28px;color:#003087;margin:16px 0}
      .body-text{font-size:15px;line-height:1.9;max-width:560px;margin:0 auto}
      .name{font-size:22px;font-weight:bold;color:#003087;text-decoration:underline}
      .sign{margin-top:50px;display:flex;justify-content:space-between;width:100%}
      .sign div{text-align:center;font-size:12px;color:#333}
      .seal{font-size:40px;margin:20px}
    </style></head><body>${ref.current.innerHTML}</body></html>`);
    w.document.close(); w.print();
  }
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="font-bold text-gray-800">Internship Completion Certificate</h2>
          <div className="flex gap-2">
            <button onClick={print} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 hover:bg-blue-700"><Printer size={14}/> Print</button>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl px-2">×</button>
          </div>
        </div>
        <div className="p-6" ref={ref}>
          <div className="border-frame border-4 border-double border-blue-800 p-10 text-center">
            <div className="logo text-2xl font-bold text-blue-800">MS Ramaiah Institute of Management</div>
            <div className="sub text-sm text-gray-500 mb-6">Bengaluru — Autonomous Institute</div>
            <div className="text-lg font-semibold tracking-widest text-gray-500 mb-2">CERTIFICATE OF INTERNSHIP</div>
            <div className="text-5xl mb-6">🎓</div>
            <p className="text-base leading-loose max-w-lg mx-auto">
              This is to certify that <strong className="text-blue-800 text-lg underline">{intern.student_name || 'Student Name'}</strong> successfully completed
              an internship at <strong>{intern.company_name}</strong> as <strong>{intern.role}</strong> from{' '}
              <strong>{intern.start_date || '—'}</strong> to <strong>{intern.end_date || '—'}</strong>.
              <br/><br/>
              The internship was completed satisfactorily. We wish them all the best in their future endeavours.
            </p>
            <div className="flex justify-between mt-16 px-8 text-sm text-gray-600">
              <div className="text-center"><div className="border-t border-gray-400 pt-2 w-36">Faculty Mentor</div></div>
              <div className="text-center"><div className="border-t border-gray-400 pt-2 w-36">Placement Director</div></div>
              <div className="text-center"><div className="border-t border-gray-400 pt-2 w-36">Principal / Director</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Internships() {
  const { user } = useAuth();
  const [tab, setTab] = useState(user.role === 'student' ? 'postings' : user.role === 'faculty' ? 'all' : 'postings');
  const [postings, setPostings] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [allInterns, setAllInterns] = useState([]);
  const [myInterns, setMyInterns] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedIntern, setSelectedIntern] = useState(null);
  const [reports, setReports] = useState([]);
  const [evaluation, setEvaluation] = useState(null);
  const [showNewPosting, setShowNewPosting] = useState(false);
  const [showNewCompany, setShowNewCompany] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showEval, setShowEval] = useState(false);
  const [showCert, setShowCert] = useState(false);
  const [form, setForm] = useState({});
  const [faculty, setFaculty] = useState([]);

  const isAdmin = ['admin','placement','registrar','hod'].includes(user.role);
  const isFaculty = user.role === 'faculty';

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [
        api.get('/internships/stats'),
        api.get('/internships/postings?status=open'),
      ];
      if (isAdmin || isFaculty) promises.push(api.get('/internships'));
      else promises.push(Promise.resolve({ data: [] }));
      if (user.role === 'student') promises.push(api.get('/internships/my'));
      else promises.push(Promise.resolve({ data: [] }));
      if (isAdmin) promises.push(api.get('/internships/companies'));
      else promises.push(Promise.resolve({ data: [] }));
      const [st, p, all, my, co] = await Promise.all(promises);
      setStats(st.data); setPostings(p.data); setAllInterns(all.data);
      setMyInterns(my.data); setCompanies(co.data);
    } catch { /* silent */ }
  }

  async function loadFaculty() {
    if (faculty.length) return;
    try { const r = await api.get('/faculty'); setFaculty(Array.isArray(r.data) ? r.data : []); } catch {}
  }

  async function openIntern(i) {
    setSelectedIntern(i);
    try {
      const [r, e] = await Promise.all([api.get(`/internships/${i.id}/reports`), api.get(`/internships/${i.id}/evaluation`)]);
      setReports(r.data); setEvaluation(e.data);
    } catch {}
  }

  async function handleApply(postingId) {
    try { await api.post('/internships/apply', { posting_id: postingId }); toast.success('Application submitted!'); loadAll(); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleStatusChange(id, status, extra = {}) {
    try { await api.put(`/internships/${id}/status`, { status, ...extra }); toast.success('Updated.'); loadAll(); if (selectedIntern?.id === id) openIntern({ ...selectedIntern, status }); }
    catch { toast.error('Failed'); }
  }

  async function handleReport(e) {
    e.preventDefault();
    try { await api.post(`/internships/${selectedIntern.id}/reports`, form); toast.success('Report submitted.'); setShowReport(false); setForm({}); openIntern(selectedIntern); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleEval(e) {
    e.preventDefault();
    try { await api.post(`/internships/${selectedIntern.id}/evaluation`, form); toast.success('Evaluation submitted. Certificate issued!'); setShowEval(false); setForm({}); loadAll(); openIntern(selectedIntern); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCreatePosting(e) {
    e.preventDefault();
    try { await api.post('/internships/postings', form); toast.success('Posting created.'); setShowNewPosting(false); setForm({}); loadAll(); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCreateCompany(e) {
    e.preventDefault();
    try { await api.post('/internships/companies', form); toast.success('Company added.'); setShowNewCompany(false); setForm({}); loadAll(); }
    catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myApplication = selectedIntern ? myInterns.find(m => m.id === selectedIntern.id) : null;
  const tabs = isAdmin ? TABS_ADMIN : isFaculty ? TABS_FACULTY : TABS_STUDENT;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Internship Management</h1>
          <p className="text-sm text-gray-500 mt-1">Apply, track progress, submit weekly reports & get certified</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <button onClick={() => { setShowNewCompany(true); setForm({}); }} className="border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50 flex items-center gap-1"><Building2 size={14}/> Add Company</button>
            <button onClick={() => { setShowNewPosting(true); setForm({ duration_weeks: 8, seats: 10, stipend: 0 }); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"><Plus size={16}/> New Posting</button>
          </div>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[['Companies', stats.companies,'text-blue-600'],['Open Postings', stats.open,'text-green-600'],['Applied/Shortlisted', stats.applied,'text-yellow-600'],['Ongoing', stats.ongoing,'text-purple-600'],['Completed', stats.completed,'text-gray-600']].map(([l,v,c]) => (
            <div key={l} className="bg-white rounded-xl border p-3 text-center">
              <p className="text-xs text-gray-500">{l}</p>
              <p className={`text-2xl font-bold ${c}`}>{v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'all' ? 'All Internships' : t === 'my' ? 'My Applications' : t === 'postings' ? 'Postings' : 'Companies'}
          </button>
        ))}
      </div>

      {/* Postings tab */}
      {tab === 'postings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {postings.length === 0 ? (
            <div className="col-span-3 bg-white rounded-xl border p-10 text-center text-gray-400"><Briefcase size={40} className="mx-auto mb-3 opacity-30"/><p>No open internship postings.</p></div>
          ) : postings.map(p => (
            <div key={p.id} className="bg-white rounded-xl border p-5 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="font-bold text-gray-800">{p.title}</h3>
                  <p className="text-sm text-blue-600 font-medium">{p.company_name}</p>
                  <p className="text-xs text-gray-400">{p.sector} · {p.company_location || p.location || '—'}</p>
                </div>
                <span className="bg-green-100 text-green-700 text-xs px-2 py-0.5 rounded-full font-medium">Open</span>
              </div>
              <div className="flex gap-3 text-xs text-gray-500 mb-3">
                <span>⏱ {p.duration_weeks}w</span>
                <span>💰 ₹{p.stipend?.toLocaleString('en-IN')}/mo</span>
                <span>👥 {p.applicants}/{p.seats} seats</span>
              </div>
              {p.last_apply_date && <p className="text-xs text-orange-600 mb-3">Apply by: {p.last_apply_date}</p>}
              {p.description && <p className="text-xs text-gray-500 mb-3 line-clamp-2">{p.description}</p>}
              {user.role === 'student' && (
                <button onClick={() => handleApply(p.id)} className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Apply Now</button>
              )}
              {isAdmin && (
                <button onClick={() => api.put(`/internships/postings/${p.id}/status`, { status: 'closed' }).then(() => { toast.success('Closed.'); loadAll(); })} className="w-full border text-gray-600 py-1.5 rounded-lg text-xs hover:bg-gray-50">Close Posting</button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* My applications */}
      {tab === 'my' && (
        <div className="flex gap-4">
          <div className="w-72 space-y-2">
            {myInterns.length === 0 ? (
              <div className="bg-white rounded-xl border p-6 text-center text-gray-400 text-sm">No applications yet.</div>
            ) : myInterns.map(i => (
              <div key={i.id} onClick={() => openIntern(i)}
                className={`bg-white rounded-xl border p-4 cursor-pointer hover:border-blue-300 transition-colors ${selectedIntern?.id === i.id ? 'border-blue-500' : ''}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-sm">{i.company_name}</p>
                    <p className="text-xs text-gray-500">{i.role}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[i.status]}`}>{i.status}</span>
                </div>
                {i.mentor_name && <p className="text-xs text-gray-400 mt-1">Mentor: {i.mentor_name}</p>}
              </div>
            ))}
          </div>
          <div className="flex-1 bg-white rounded-xl border shadow-sm p-6">
            {!selectedIntern ? (
              <div className="h-full flex items-center justify-center text-gray-300"><div className="text-center"><Briefcase size={48} className="mx-auto mb-3 opacity-30"/><p>Select an application</p></div></div>
            ) : (
              <div className="space-y-5">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-xl font-bold">{selectedIntern.company_name}</h2>
                    <p className="text-gray-500">{selectedIntern.role} · {selectedIntern.location || '—'}</p>
                    {selectedIntern.mentor_name && <p className="text-sm text-blue-600">Mentor: {selectedIntern.mentor_name}</p>}
                  </div>
                  <div className="flex gap-2">
                    {selectedIntern.completion_certificate_issued === 1 && (
                      <button onClick={() => setShowCert(true)} className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700"><Star size={14}/> Certificate</button>
                    )}
                    {selectedIntern.status === 'ongoing' && (
                      <button onClick={() => { setShowReport(true); setForm({ week_number: (reports.length + 1) }); }} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-blue-700 flex items-center gap-1"><Plus size={14}/> Weekly Report</button>
                    )}
                  </div>
                </div>
                {/* Weekly Reports */}
                {reports.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Weekly Reports ({reports.length})</h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {reports.map(r => (
                        <div key={r.id} className={`rounded-xl p-4 ${r.report_status === 'reviewed' ? 'bg-green-50' : r.report_status === 'revision_needed' ? 'bg-red-50' : 'bg-blue-50'}`}>
                          <div className="flex justify-between items-center mb-1">
                            <p className="text-sm font-semibold">Week {r.week_number}</p>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.report_status === 'reviewed' ? 'bg-green-100 text-green-700' : r.report_status === 'revision_needed' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>{r.report_status}</span>
                          </div>
                          <p className="text-sm text-gray-700">{r.tasks_done}</p>
                          {r.faculty_remarks && <p className="text-xs text-purple-700 mt-2 italic">Mentor: {r.faculty_remarks}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* Evaluation */}
                {evaluation && (
                  <div className="bg-green-50 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-green-700 mb-3">Company Evaluation</h3>
                    <div className="grid grid-cols-3 gap-3 text-sm">
                      {[['Task Completion', evaluation.task_completion],['Communication', evaluation.communication],['Initiative', evaluation.initiative],['Technical Skills', evaluation.technical_skills],['Teamwork', evaluation.teamwork],['Overall', evaluation.overall]].map(([l,v]) => (
                        <div key={l} className="text-center"><p className="text-xs text-gray-500">{l}</p><p className="text-xl font-bold text-green-700">{v}/10</p></div>
                      ))}
                    </div>
                    {evaluation.strengths && <p className="text-xs text-gray-600 mt-2"><strong>Strengths:</strong> {evaluation.strengths}</p>}
                    {evaluation.improvements && <p className="text-xs text-gray-600 mt-1"><strong>To improve:</strong> {evaluation.improvements}</p>}
                    {evaluation.rehire_recommendation === 1 && <p className="text-xs text-green-700 font-semibold mt-2">✓ Recommended for re-hire</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* All internships (admin/faculty) */}
      {tab === 'all' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Student</th>
                <th className="px-4 py-3 text-left">Company / Role</th>
                <th className="px-4 py-3 text-left">Mentor</th>
                <th className="px-4 py-3 text-left">Duration</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {allInterns.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-gray-400">No internship records.</td></tr>
              ) : allInterns.map(i => (
                <tr key={i.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3"><p className="font-medium">{i.student_name}</p><p className="text-xs text-gray-400">{i.department || '—'}</p></td>
                  <td className="px-4 py-3"><p className="font-medium">{i.company_name}</p><p className="text-xs text-gray-400">{i.role}</p></td>
                  <td className="px-4 py-3 text-gray-600">{i.mentor_name || '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{i.start_date || '—'} → {i.end_date || '—'}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[i.status]}`}>{i.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 flex-wrap">
                      {isAdmin && i.status === 'applied' && <button onClick={() => handleStatusChange(i.id,'shortlisted')} className="text-yellow-600 text-xs hover:underline">Shortlist</button>}
                      {isAdmin && i.status === 'shortlisted' && <button onClick={async () => { await loadFaculty(); setSelectedIntern(i); setForm({ status:'confirmed' }); }} className="text-purple-600 text-xs hover:underline">Confirm</button>}
                      {isAdmin && i.status === 'confirmed' && <button onClick={() => handleStatusChange(i.id,'ongoing')} className="text-green-600 text-xs hover:underline">Start</button>}
                      {isAdmin && i.status === 'ongoing' && <button onClick={() => { setSelectedIntern(i); setShowEval(true); setForm({}); }} className="text-blue-600 text-xs hover:underline">Evaluate</button>}
                      <button onClick={() => openIntern(i)} className="text-gray-500 text-xs hover:underline">View</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Companies tab */}
      {tab === 'companies' && isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {companies.map(c => (
            <div key={c.id} className="bg-white rounded-xl border p-4 hover:shadow-sm">
              <h3 className="font-semibold text-gray-800">{c.name}</h3>
              <p className="text-xs text-gray-400">{c.sector} · {c.location || '—'}</p>
              {c.contact_person && <p className="text-sm text-gray-600 mt-2">{c.contact_person}</p>}
              {c.contact_email && <p className="text-xs text-blue-500">{c.contact_email}</p>}
              {(c.stipend_min > 0 || c.stipend_max > 0) && <p className="text-xs text-green-600 mt-1">Stipend: ₹{c.stipend_min?.toLocaleString()}–{c.stipend_max?.toLocaleString()}/mo</p>}
            </div>
          ))}
        </div>
      )}

      {/* Weekly Report Modal */}
      {showReport && selectedIntern && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleReport} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h2 className="text-lg font-bold">Weekly Progress Report — Week {form.week_number}</h2>
            {[['tasks_done','Tasks Completed *',true],['learnings','Key Learnings',false],['challenges','Challenges Faced',false],['next_week_plan','Next Week Plan',false]].map(([k,l,req]) => (
              <div key={k}>
                <label className="block text-xs text-gray-500 mb-1">{l}</label>
                <textarea value={form[k]||''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} required={req} rows={3} className="w-full border rounded-lg px-3 py-2 text-sm resize-none"/>
              </div>
            ))}
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Submit Report</button>
              <button type="button" onClick={() => setShowReport(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Evaluation Modal */}
      {showEval && selectedIntern && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleEval} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold">Company Evaluation — {selectedIntern.student_name}</h2>
            <div className="grid grid-cols-2 gap-3">
              {[['task_completion','Task Completion'],['communication','Communication'],['initiative','Initiative'],['technical_skills','Technical Skills'],['teamwork','Teamwork'],['overall','Overall Rating']].map(([k,l]) => (
                <div key={k}>
                  <label className="block text-xs text-gray-500 mb-1">{l} (0–10)</label>
                  <input type="number" min="0" max="10" value={form[k]??''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
                </div>
              ))}
            </div>
            {[['strengths','Strengths'],['improvements','Areas to Improve'],['evaluator_name','Evaluator Name'],['evaluator_designation','Evaluator Designation']].map(([k,l]) => (
              <div key={k}>
                <label className="block text-xs text-gray-500 mb-1">{l}</label>
                <input value={form[k]||''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
            ))}
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input type="checkbox" checked={!!form.rehire_recommendation} onChange={e => setForm(f=>({...f,rehire_recommendation:e.target.checked}))} className="rounded"/> Recommended for Re-hire
            </label>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700">Submit & Issue Certificate</button>
              <button type="button" onClick={() => setShowEval(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* New Posting Modal */}
      {showNewPosting && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreatePosting} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold">Create Internship Posting</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Company *</label>
              <select value={form.company_id||''} onChange={e => setForm(f=>({...f,company_id:e.target.value}))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                <option value="">Select Company</option>
                {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Role / Title *</label>
              <input value={form.title||''} onChange={e => setForm(f=>({...f,title:e.target.value}))} required placeholder="e.g. Marketing Intern" className="w-full border rounded-lg px-3 py-2 text-sm"/>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Description</label>
              <textarea value={form.description||''} onChange={e => setForm(f=>({...f,description:e.target.value}))} rows={3} className="w-full border rounded-lg px-3 py-2 text-sm resize-none"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[['duration_weeks','Duration (weeks)','number'],['stipend','Monthly Stipend (₹)','number'],['seats','Seats','number'],['batch','Target Batch','text'],['start_date','Start Date','date'],['last_apply_date','Apply By','date']].map(([k,l,t]) => (
                <div key={k}>
                  <label className="block text-xs text-gray-500 mb-1">{l}</label>
                  <input type={t} value={form[k]??''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Create Posting</button>
              <button type="button" onClick={() => setShowNewPosting(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* New Company Modal */}
      {showNewCompany && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreateCompany} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold">Add Internship Company</h2>
            {[['name','Company Name *','text',true],['sector','Sector','text',false],['location','Location','text',false],['contact_person','Contact Person','text',false],['contact_email','Contact Email','email',false],['contact_phone','Contact Phone','tel',false]].map(([k,l,t,req]) => (
              <div key={k}>
                <label className="block text-xs text-gray-500 mb-1">{l}</label>
                <input type={t} value={form[k]||''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} required={req} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs text-gray-500 mb-1">Min Stipend (₹)</label><input type="number" min="0" value={form.stipend_min||''} onChange={e => setForm(f=>({...f,stipend_min:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/></div>
              <div><label className="block text-xs text-gray-500 mb-1">Max Stipend (₹)</label><input type="number" min="0" value={form.stipend_max||''} onChange={e => setForm(f=>({...f,stipend_max:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/></div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Add Company</button>
              <button type="button" onClick={() => setShowNewCompany(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {showCert && selectedIntern && <CertificateModal intern={selectedIntern} onClose={() => setShowCert(false)} />}
    </div>
  );
}
