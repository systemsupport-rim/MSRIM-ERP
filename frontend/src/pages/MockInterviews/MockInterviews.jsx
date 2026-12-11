import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Mic, Plus, Users, Star, Calendar } from 'lucide-react';

const SESSION_TYPES = ['mock_pi','group_discussion','case_study','presentation','aptitude','hr_round'];
const TYPE_LABELS = { mock_pi:'Mock PI', group_discussion:'Group Discussion', case_study:'Case Study', presentation:'Presentation', aptitude:'Aptitude', hr_round:'HR Round' };
const STATUS_COLORS = { scheduled:'bg-blue-100 text-blue-700', ongoing:'bg-yellow-100 text-yellow-700', completed:'bg-green-100 text-green-700', cancelled:'bg-red-100 text-red-700' };

function ScoreBar({ label, value, max = 10 }) {
  const pct = Math.round((value / max) * 100);
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 mb-0.5">
        <span>{label}</span><span className="font-medium text-gray-700">{value}/{max}</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }}/>
      </div>
    </div>
  );
}

export default function MockInterviews() {
  const { user } = useAuth();
  const [tab, setTab] = useState('sessions');
  const [sessions, setSessions] = useState([]);
  const [mySessions, setMySessions] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [showFeedback, setShowFeedback] = useState(null);
  const [form, setForm] = useState({});

  const isAdmin = ['admin','placement','registrar','hod','faculty'].includes(user.role);
  const isStudent = user.role === 'student';

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [st, sess, my] = await Promise.all([
        api.get('/mock-interviews/stats'),
        api.get('/mock-interviews/sessions'),
        api.get('/mock-interviews/my-sessions'),
      ]);
      setStats(st.data); setSessions(sess.data); setMySessions(my.data);
    } catch { /* silent */ }
  }

  async function openSession(s) {
    setSelected(s);
    try { const r = await api.get(`/mock-interviews/sessions/${s.id}`); setDetail(r.data); }
    catch { setDetail(null); }
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.post('/mock-interviews/sessions', form);
      toast.success('Session created.'); setShowNew(false); setForm({}); loadAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleRegister(sessionId) {
    try { await api.post(`/mock-interviews/sessions/${sessionId}/register`, {}); toast.success('Registered!'); loadAll(); }
    catch (err) { toast.error(err.response?.data?.error || 'Already registered or session full'); }
  }

  async function handleFeedback(e) {
    e.preventDefault();
    try {
      await api.post(`/mock-interviews/feedback/${showFeedback.id}`, form);
      toast.success('Feedback saved.'); setShowFeedback(null); setForm({});
      if (selected) openSession(selected);
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleStatusChange(sessionId, status) {
    try { await api.put(`/mock-interviews/sessions/${sessionId}`, { status }); toast.success('Updated.'); loadAll(); if (selected?.id === sessionId) openSession(selected); }
    catch { toast.error('Failed'); }
  }

  const tabs = isStudent ? ['sessions','my'] : ['sessions','manage'];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Mock Interviews & GD</h1>
          <p className="text-sm text-gray-500 mt-1">Practice sessions — PI, GD, case study & aptitude rounds</p>
        </div>
        {isAdmin && (
          <button onClick={() => { setShowNew(true); setForm({ max_participants: 30, duration_minutes: 30 }); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2">
            <Plus size={16}/> Schedule Session
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[['Total Sessions', stats.total,'text-blue-600'],['Upcoming', stats.upcoming,'text-green-600'],['Completed', stats.completed,'text-gray-600'],['My Sessions', stats.myCount,'text-purple-600']].map(([l,v,c]) => (
            <div key={l} className="bg-white rounded-xl border p-3 text-center">
              <p className="text-xs text-gray-500">{l}</p>
              <p className={`text-2xl font-bold ${c}`}>{v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {tabs.map(t => (
          <button key={t} onClick={() => { setTab(t); setSelected(null); setDetail(null); }}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'sessions' ? 'Upcoming Sessions' : t === 'my' ? 'My Sessions' : 'Manage Sessions'}
          </button>
        ))}
      </div>

      {/* Upcoming sessions */}
      {tab === 'sessions' && (
        <div className="flex gap-4">
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.filter(s => s.status === 'scheduled').length === 0 ? (
              <div className="col-span-2 bg-white rounded-xl border p-10 text-center text-gray-400">
                <Mic size={40} className="mx-auto mb-3 opacity-30"/><p>No upcoming sessions.</p>
              </div>
            ) : sessions.filter(s => s.status === 'scheduled').map(s => (
              <div key={s.id} className="bg-white rounded-xl border p-5 hover:shadow-md cursor-pointer transition-shadow" onClick={() => openSession(s)}>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-bold text-gray-800">{s.title}</h3>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{TYPE_LABELS[s.session_type]}</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[s.status]}`}>{s.status}</span>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <div className="flex items-center gap-1"><Calendar size={12}/> {new Date(s.scheduled_at).toLocaleString('en-IN')}</div>
                  {s.venue && <div>Venue: {s.venue}</div>}
                  <div>Organizer: {s.organizer_name || '—'}</div>
                  <div>Registered: {s.registered_count}/{s.max_participants}</div>
                </div>
                {isStudent && (
                  <button onClick={e => { e.stopPropagation(); handleRegister(s.id); }} className="mt-3 w-full bg-blue-600 text-white py-1.5 rounded-lg text-sm hover:bg-blue-700">
                    Register
                  </button>
                )}
              </div>
            ))}
          </div>
          {selected && detail && (
            <div className="w-80 bg-white rounded-xl border p-5 shadow-sm space-y-4 self-start">
              <div>
                <h3 className="font-bold text-gray-800">{detail.session.title}</h3>
                <p className="text-xs text-gray-400 mt-1">{TYPE_LABELS[detail.session.session_type]} · {detail.session.duration_minutes} min</p>
              </div>
              {detail.session.instructions && <p className="text-xs text-gray-600 bg-blue-50 rounded-lg p-3">{detail.session.instructions}</p>}
              {detail.panels.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2">Panel Members</p>
                  {detail.panels.map(p => (
                    <div key={p.id} className="text-xs text-gray-600 py-1 border-b last:border-0">
                      <span className="font-medium">{p.panelist_name}</span>
                      {p.panelist_designation && <span className="text-gray-400"> · {p.panelist_designation}</span>}
                    </div>
                  ))}
                </div>
              )}
              {detail.registrations.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2">Registered ({detail.registrations.length})</p>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {detail.registrations.map(r => (
                      <div key={r.id} className="flex justify-between items-center text-xs py-1 border-b last:border-0">
                        <div>
                          <p className="font-medium text-gray-700">{r.student_name}</p>
                          <p className="text-gray-400">{r.department}</p>
                        </div>
                        {isAdmin && r.status === 'registered' && detail.session.status === 'ongoing' && (
                          <button onClick={() => { setShowFeedback(r); setForm({ overall: 5 }); }} className="text-blue-600 text-xs hover:underline flex items-center gap-1">
                            <Star size={10}/> Feedback
                          </button>
                        )}
                        {r.feedback_overall && <span className="bg-green-100 text-green-700 px-1.5 py-0.5 rounded text-xs">{r.feedback_overall}/10</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {isAdmin && (
                <div className="flex gap-2 flex-wrap">
                  {detail.session.status === 'scheduled' && <button onClick={() => handleStatusChange(detail.session.id, 'ongoing')} className="text-xs bg-yellow-500 text-white px-2 py-1 rounded-lg hover:bg-yellow-600">Start</button>}
                  {detail.session.status === 'ongoing' && <button onClick={() => handleStatusChange(detail.session.id, 'completed')} className="text-xs bg-green-600 text-white px-2 py-1 rounded-lg hover:bg-green-700">Complete</button>}
                  <button onClick={() => handleStatusChange(detail.session.id, 'cancelled')} className="text-xs border text-red-500 px-2 py-1 rounded-lg hover:bg-red-50">Cancel</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* My sessions (student) */}
      {tab === 'my' && (
        <div className="space-y-4">
          {mySessions.length === 0 ? (
            <div className="bg-white rounded-xl border p-10 text-center text-gray-400"><Mic size={40} className="mx-auto mb-3 opacity-30"/><p>Not registered for any sessions yet.</p></div>
          ) : mySessions.map(s => (
            <div key={s.id} className="bg-white rounded-xl border p-5">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="font-semibold text-gray-800">{s.title}</h3>
                  <div className="flex gap-2 mt-1">
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{TYPE_LABELS[s.session_type]}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[s.status] || 'bg-gray-100 text-gray-600'}`}>{s.status}</span>
                  </div>
                </div>
                <p className="text-xs text-gray-400">{new Date(s.scheduled_at).toLocaleString('en-IN')}</p>
              </div>
              {s.feedback_overall && (
                <div className="bg-blue-50 rounded-xl p-4 mt-3 space-y-2">
                  <p className="text-xs font-semibold text-blue-700 mb-2">Your Feedback</p>
                  {[['Communication', s.communication],['Confidence', s.confidence],['Subject Knowledge', s.subject_knowledge],['Problem Solving', s.problem_solving],['Presentation', s.presentation],['Overall', s.feedback_overall]].map(([l,v]) => v != null && (
                    <ScoreBar key={l} label={l} value={v} />
                  ))}
                  {s.strengths && <p className="text-xs text-green-700 mt-2"><strong>Strengths:</strong> {s.strengths}</p>}
                  {s.areas_to_improve && <p className="text-xs text-orange-600 mt-1"><strong>To improve:</strong> {s.areas_to_improve}</p>}
                  {s.remarks && <p className="text-xs text-gray-500 italic mt-1">{s.remarks}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Manage (admin) */}
      {tab === 'manage' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Session</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-center">Registered</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sessions.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-gray-400">No sessions.</td></tr>
              ) : sessions.map(s => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{s.title}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{TYPE_LABELS[s.session_type]}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{new Date(s.scheduled_at).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-center">{s.registered_count}/{s.max_participants}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[s.status]}`}>{s.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 flex-wrap">
                      <button onClick={() => openSession(s)} className="text-blue-600 text-xs hover:underline">View</button>
                      {s.status === 'scheduled' && <button onClick={() => handleStatusChange(s.id,'ongoing')} className="text-yellow-600 text-xs hover:underline">Start</button>}
                      {s.status === 'ongoing' && <button onClick={() => handleStatusChange(s.id,'completed')} className="text-green-600 text-xs hover:underline">Complete</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create session modal */}
      {showNew && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold flex items-center gap-2"><Mic size={18}/> Schedule Session</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Title *</label>
              <input value={form.title||''} onChange={e => setForm(f=>({...f,title:e.target.value}))} required placeholder="e.g. Mock PI – MBA Batch 2026" className="w-full border rounded-lg px-3 py-2 text-sm"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Session Type *</label>
                <select value={form.session_type||''} onChange={e => setForm(f=>({...f,session_type:e.target.value}))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="">Select Type</option>
                  {SESSION_TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Date & Time *</label>
                <input type="datetime-local" value={form.scheduled_at||''} onChange={e => setForm(f=>({...f,scheduled_at:e.target.value}))} required className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Venue</label>
                <input value={form.venue||''} onChange={e => setForm(f=>({...f,venue:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Target Batch</label>
                <input value={form.batch||''} onChange={e => setForm(f=>({...f,batch:e.target.value}))} placeholder="e.g. MBA 2024-26" className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Max Participants</label>
                <input type="number" min="1" value={form.max_participants||30} onChange={e => setForm(f=>({...f,max_participants:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Duration (minutes)</label>
                <input type="number" min="10" value={form.duration_minutes||30} onChange={e => setForm(f=>({...f,duration_minutes:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Instructions for Students</label>
              <textarea value={form.instructions||''} onChange={e => setForm(f=>({...f,instructions:e.target.value}))} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm resize-none"/>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Create Session</button>
              <button type="button" onClick={() => setShowNew(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Feedback modal */}
      {showFeedback && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleFeedback} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold flex items-center gap-2"><Star size={18}/> Feedback — {showFeedback.student_name}</h2>
            <div className="grid grid-cols-2 gap-3">
              {[['communication','Communication'],['confidence','Confidence'],['subject_knowledge','Subject Knowledge'],['problem_solving','Problem Solving'],['presentation','Presentation'],['overall','Overall']].map(([k,l]) => (
                <div key={k}>
                  <label className="block text-xs text-gray-500 mb-1">{l} (0–10)</label>
                  <input type="number" min="0" max="10" value={form[k]??''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
                </div>
              ))}
            </div>
            {[['strengths','Strengths'],['areas_to_improve','Areas to Improve'],['remarks','Remarks']].map(([k,l]) => (
              <div key={k}>
                <label className="block text-xs text-gray-500 mb-1">{l}</label>
                <textarea value={form[k]||''} onChange={e => setForm(f=>({...f,[k]:e.target.value}))} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm resize-none"/>
              </div>
            ))}
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Save Feedback</button>
              <button type="button" onClick={() => setShowFeedback(null)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
