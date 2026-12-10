import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Star, Plus, ChevronRight, Award, Users, ClipboardList } from 'lucide-react';

const STATUS_COLORS = { pending:'bg-gray-100 text-gray-600', self_submitted:'bg-blue-100 text-blue-700', hod_reviewed:'bg-purple-100 text-purple-700', completed:'bg-green-100 text-green-700' };
const CYCLE_COLORS = { draft:'bg-gray-100 text-gray-600', open:'bg-green-100 text-green-700', hod_review:'bg-orange-100 text-orange-700', closed:'bg-blue-100 text-blue-700' };
const GRADE_COLORS = { 'A+':'bg-green-100 text-green-700', A:'bg-blue-100 text-blue-700', 'B+':'bg-purple-100 text-purple-700', B:'bg-yellow-100 text-yellow-700', C:'bg-red-100 text-red-700' };
const CATS = ['teaching', 'research', 'service', 'administration'];

export default function Appraisal() {
  const { user } = useAuth();
  const [tab, setTab] = useState('my');
  const [cycles, setCycles] = useState([]);
  const [myAppraisals, setMyAppraisals] = useState([]);
  const [stats, setStats] = useState(null);
  const [criteria, setCriteria] = useState([]);
  const [selectedCycle, setSelectedCycle] = useState(null);
  const [cycleAppraisals, setCycleAppraisals] = useState([]);
  const [appraisalDetail, setAppraisalDetail] = useState(null);
  const [scores, setScores] = useState({});
  const [remarks, setRemarks] = useState('');
  const [showNewCycle, setShowNewCycle] = useState(false);
  const [form, setForm] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = ['admin', 'registrar', 'hod'].includes(user.role);
  const isFaculty = ['faculty', 'hod'].includes(user.role);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/appraisal/criteria')];
      if (isAdmin) promises.push(api.get('/appraisal/cycles'), api.get('/appraisal/stats/overview'));
      else promises.push(Promise.resolve({ data: [] }), Promise.resolve({ data: null }));
      if (isFaculty || user.role === 'faculty') promises.push(api.get('/appraisal/my'));
      else promises.push(Promise.resolve({ data: [] }));
      const [cr, cy, st, my] = await Promise.all(promises);
      setCriteria(cr.data);
      setCycles(cy.data);
      setStats(st.data);
      setMyAppraisals(my.data);
    } catch { /* silent */ }
  }

  async function openCycle(cycle) {
    setSelectedCycle(cycle);
    try {
      const r = await api.get(`/appraisal/cycle/${cycle.id}`);
      setCycleAppraisals(r.data);
    } catch { /* silent */ }
  }

  async function openAppraisal(ap) {
    try {
      const r = await api.get(`/appraisal/${ap.id}`);
      setAppraisalDetail(r.data);
      const s = {};
      r.data.scores.forEach(sc => { if (!s[sc.scorer_type]) s[sc.scorer_type] = {}; s[sc.scorer_type][sc.criteria_id] = sc.score; });
      setScores(s);
      setRemarks('');
    } catch { /* silent */ }
  }

  async function handleSelfSubmit() {
    setSubmitting(true);
    try {
      const scoreList = Object.entries(scores.self || {}).map(([criteria_id, score]) => ({ criteria_id: parseInt(criteria_id), score: parseFloat(score) }));
      if (scoreList.length === 0) { toast.error('Please score all criteria.'); return; }
      const r = await api.post(`/appraisal/${appraisalDetail.appraisal.id}/self-scores`, { scores: scoreList, remarks });
      toast.success(`Self-appraisal submitted. Score: ${r.data.selfScore}/10`);
      loadAll();
      openAppraisal(appraisalDetail.appraisal);
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setSubmitting(false); }
  }

  async function handleHodSubmit() {
    setSubmitting(true);
    try {
      const scoreList = Object.entries(scores.hod || {}).map(([criteria_id, score]) => ({ criteria_id: parseInt(criteria_id), score: parseFloat(score) }));
      const r = await api.post(`/appraisal/${appraisalDetail.appraisal.id}/hod-scores`, { scores: scoreList, remarks });
      toast.success(`HOD review done. Final Score: ${r.data.finalScore}/10 (${r.data.grade})`);
      loadAll();
      openCycle(selectedCycle);
      setAppraisalDetail(null);
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setSubmitting(false); }
  }

  async function handleCreateCycle(e) {
    e.preventDefault();
    try {
      await api.post('/appraisal/cycles', form);
      toast.success('Appraisal cycle created.');
      setShowNewCycle(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCycleStatus(id, status) {
    try {
      await api.put(`/appraisal/cycles/${id}/status`, { status });
      toast.success(`Cycle ${status === 'open' ? 'opened — faculty appraisals created' : 'status updated'}.`);
      loadAll();
    } catch { toast.error('Failed'); }
  }

  const groupedCriteria = CATS.reduce((g, cat) => { g[cat] = criteria.filter(c => c.category === cat); return g; }, {});

  const ScoringPanel = ({ scorerType, apData }) => {
    const myScores = scores[scorerType] || {};
    const isOwn = scorerType === 'self' && apData.appraisal.faculty_id === user.id;
    const isHod = scorerType === 'hod' && isAdmin;
    const canScore = (isOwn && apData.appraisal.status === 'pending') || (isHod && apData.appraisal.status === 'self_submitted');
    return (
      <div className="space-y-4">
        {CATS.map(cat => groupedCriteria[cat]?.length > 0 && (
          <div key={cat}>
            <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2 capitalize">{cat}</h4>
            <div className="space-y-2">
              {groupedCriteria[cat].map(c => {
                const existing = apData.scores.find(s => s.criteria_id === c.id && s.scorer_type === scorerType);
                const val = myScores[c.id] ?? (existing?.score ?? '');
                return (
                  <div key={c.id} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-800">{c.criterion}</p>
                      <p className="text-xs text-gray-400">Max: {c.max_score} · Weight: {c.weight}×</p>
                    </div>
                    {canScore ? (
                      <input type="number" min="0" max={c.max_score} step="0.5" value={val}
                        onChange={e => setScores(s => ({ ...s, [scorerType]: { ...s[scorerType], [c.id]: e.target.value } }))}
                        className="w-20 border rounded-lg px-2 py-1 text-sm text-center" />
                    ) : (
                      <span className={`text-sm font-bold px-3 py-1 rounded-lg ${val !== '' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
                        {val !== '' ? `${val}/${c.max_score}` : '—'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {canScore && (
          <div>
            <label className="block text-xs text-gray-500 mb-1">Remarks</label>
            <textarea value={remarks} onChange={e => setRemarks(e.target.value)} rows={3} className="w-full border rounded-lg px-3 py-2 text-sm resize-none" placeholder="Overall remarks..." />
            <button onClick={scorerType === 'self' ? handleSelfSubmit : handleHodSubmit}
              disabled={submitting}
              className="mt-3 w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-60">
              {submitting ? 'Submitting…' : scorerType === 'self' ? 'Submit Self-Appraisal' : 'Submit HOD Review'}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Faculty Appraisal</h1>
          <p className="text-sm text-gray-500 mt-1">Annual 360° performance review — Self, HOD & Student ratings</p>
        </div>
        {isAdmin && (
          <button onClick={() => { setShowNewCycle(true); setForm({}); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2"><Plus size={16}/> New Cycle</button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[['Cycles', stats.cycles, 'text-blue-600'], ['Open', stats.open, 'text-green-600'], ['Pending', stats.pending, 'text-yellow-600'], ['Submitted', stats.submitted, 'text-purple-600'], ['Completed', stats.completed, 'text-gray-600']].map(([l, v, c]) => (
            <div key={l} className="bg-white rounded-xl border p-3 text-center">
              <p className="text-xs text-gray-500">{l}</p>
              <p className={`text-2xl font-bold ${c}`}>{v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {(isFaculty ? ['my', 'cycles'] : ['cycles']).concat(isAdmin ? [] : []).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'my' ? 'My Appraisals' : 'All Cycles'}
          </button>
        ))}
        {!isFaculty && isAdmin && ['cycles'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            All Cycles
          </button>
        ))}
      </div>

      {/* My Appraisals */}
      {tab === 'my' && (
        <div className="space-y-3">
          {myAppraisals.length === 0 ? (
            <div className="bg-white rounded-xl border p-10 text-center text-gray-400"><Star size={40} className="mx-auto mb-3 opacity-30"/><p>No appraisals found. Wait for a cycle to open.</p></div>
          ) : myAppraisals.map(ap => (
            <div key={ap.id} className="bg-white rounded-xl border p-5 hover:border-blue-300 transition-colors cursor-pointer" onClick={() => openAppraisal(ap)}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-gray-800">{ap.cycle_name}</h3>
                  <p className="text-sm text-gray-500">{ap.academic_year}</p>
                </div>
                <div className="flex gap-2">
                  {ap.final_score && <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLORS[ap.grade] || 'bg-gray-100 text-gray-600'}`}>{ap.grade} · {ap.final_score}/10</span>}
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[ap.status]}`}>{ap.status.replace(/_/g, ' ')}</span>
                </div>
              </div>
              {ap.status === 'pending' && ap.cycle_status === 'open' && (
                <p className="text-xs text-blue-600 mt-2 font-medium">→ Click to fill your self-appraisal {ap.self_deadline ? `(deadline: ${ap.self_deadline})` : ''}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Cycles tab */}
      {tab === 'cycles' && (
        <div className="flex gap-4">
          <div className="w-64 space-y-2">
            {cycles.length === 0 ? (
              <div className="bg-white rounded-xl border p-6 text-center text-gray-400 text-sm">No cycles yet.</div>
            ) : cycles.map(c => (
              <div key={c.id} onClick={() => openCycle(c)}
                className={`bg-white rounded-xl border p-4 cursor-pointer hover:border-blue-300 ${selectedCycle?.id === c.id ? 'border-blue-500 shadow-sm' : ''}`}>
                <div className="flex justify-between">
                  <p className="font-medium text-sm text-gray-800">{c.name}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${CYCLE_COLORS[c.status]}`}>{c.status}</span>
                </div>
                <p className="text-xs text-gray-400 mt-1">{c.academic_year}</p>
                <p className="text-xs text-gray-400">{c.start_date} → {c.end_date}</p>
                {isAdmin && c.status === 'draft' && (
                  <button onClick={e => { e.stopPropagation(); handleCycleStatus(c.id, 'open'); }} className="mt-2 w-full text-xs bg-green-600 text-white py-1 rounded-lg hover:bg-green-700">Open Cycle</button>
                )}
                {isAdmin && c.status === 'open' && (
                  <button onClick={e => { e.stopPropagation(); handleCycleStatus(c.id, 'hod_review'); }} className="mt-2 w-full text-xs bg-purple-600 text-white py-1 rounded-lg hover:bg-purple-700">Move to HOD Review</button>
                )}
                {isAdmin && c.status === 'hod_review' && (
                  <button onClick={e => { e.stopPropagation(); handleCycleStatus(c.id, 'closed'); }} className="mt-2 w-full text-xs bg-gray-600 text-white py-1 rounded-lg hover:bg-gray-700">Close Cycle</button>
                )}
              </div>
            ))}
          </div>

          <div className="flex-1 bg-white rounded-xl border shadow-sm">
            {!selectedCycle ? (
              <div className="h-full flex items-center justify-center text-gray-300"><div className="text-center"><ClipboardList size={48} className="mx-auto mb-3 opacity-30"/><p>Select a cycle</p></div></div>
            ) : (
              <div className="p-6 space-y-4">
                <h2 className="text-lg font-bold text-gray-800">{selectedCycle.name} — Faculty List</h2>
                <div className="overflow-auto max-h-96">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">Faculty</th>
                        <th className="px-3 py-2 text-left">Status</th>
                        <th className="px-3 py-2 text-right">Self</th>
                        <th className="px-3 py-2 text-right">HOD</th>
                        <th className="px-3 py-2 text-right">Final</th>
                        <th className="px-3 py-2 text-left">Grade</th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {cycleAppraisals.map(ap => (
                        <tr key={ap.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2">
                            <p className="font-medium">{ap.faculty_name}</p>
                            <p className="text-xs text-gray-400">{ap.department || '—'}</p>
                          </td>
                          <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[ap.status]}`}>{ap.status.replace(/_/g, ' ')}</span></td>
                          <td className="px-3 py-2 text-right">{ap.self_score ?? '—'}</td>
                          <td className="px-3 py-2 text-right">{ap.hod_score ?? '—'}</td>
                          <td className="px-3 py-2 text-right font-bold">{ap.final_score ?? '—'}</td>
                          <td className="px-3 py-2">{ap.grade ? <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLORS[ap.grade]}`}>{ap.grade}</span> : '—'}</td>
                          <td className="px-3 py-2">
                            {isAdmin && ap.status === 'self_submitted' && (
                              <button onClick={() => openAppraisal(ap)} className="text-purple-600 text-xs hover:underline">Review</button>
                            )}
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

      {/* Appraisal Detail Overlay */}
      {appraisalDetail && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="text-lg font-bold text-gray-800">{appraisalDetail.appraisal.faculty_name || 'My Appraisal'}</h2>
                <p className="text-sm text-gray-500">{appraisalDetail.appraisal.cycle_name} · {appraisalDetail.appraisal.academic_year}</p>
              </div>
              <div className="flex gap-2 items-center">
                {appraisalDetail.appraisal.final_score && (
                  <span className={`px-3 py-1 rounded-full text-sm font-bold ${GRADE_COLORS[appraisalDetail.appraisal.grade]}`}>{appraisalDetail.appraisal.grade} · {appraisalDetail.appraisal.final_score}/10</span>
                )}
                <button onClick={() => setAppraisalDetail(null)} className="text-gray-400 hover:text-gray-600 text-xl px-2">×</button>
              </div>
            </div>
            <div className="p-5 space-y-6">
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">
                  {appraisalDetail.appraisal.faculty_id === user.id && appraisalDetail.appraisal.status === 'pending'
                    ? 'Self-Appraisal — Fill Your Scores'
                    : isAdmin && appraisalDetail.appraisal.status === 'self_submitted'
                      ? 'HOD Review — Rate the Faculty'
                      : 'Appraisal Scores'}
                </h3>
                <ScoringPanel
                  scorerType={isAdmin && appraisalDetail.appraisal.status === 'self_submitted' ? 'hod' : 'self'}
                  apData={appraisalDetail}
                />
              </div>
              {appraisalDetail.appraisal.self_remarks && (
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs font-semibold text-blue-700 mb-1">Faculty Remarks</p>
                  <p className="text-sm text-gray-700">{appraisalDetail.appraisal.self_remarks}</p>
                </div>
              )}
              {appraisalDetail.appraisal.hod_remarks && (
                <div className="bg-purple-50 rounded-xl p-4">
                  <p className="text-xs font-semibold text-purple-700 mb-1">HOD Remarks</p>
                  <p className="text-sm text-gray-700">{appraisalDetail.appraisal.hod_remarks}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Cycle Modal */}
      {showNewCycle && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreateCycle} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">New Appraisal Cycle</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Cycle Name *</label>
              <input value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required placeholder="e.g. Annual Appraisal 2026-27" className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Academic Year *</label>
              <input value={form.academic_year || ''} onChange={e => setForm(f => ({ ...f, academic_year: e.target.value }))} required placeholder="2026-2027" className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[['start_date','Start Date'],['end_date','End Date'],['self_deadline','Self Deadline'],['hod_deadline','HOD Deadline']].map(([k, l]) => (
                <div key={k}>
                  <label className="block text-xs text-gray-500 mb-1">{l}{k.endsWith('date') ? ' *' : ''}</label>
                  <input type="date" value={form[k] || ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} required={k.endsWith('date')} className="w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Create Cycle</button>
              <button type="button" onClick={() => setShowNewCycle(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
