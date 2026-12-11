import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Target, RefreshCw, Users, TrendingUp } from 'lucide-react';

const LEVEL_COLORS = {
  ready: 'text-green-600 bg-green-100',
  good: 'text-blue-600 bg-blue-100',
  needs_work: 'text-yellow-600 bg-yellow-100',
  critical: 'text-red-600 bg-red-100',
};
const LEVEL_LABELS = { ready: 'Placement Ready', good: 'Good Progress', needs_work: 'Needs Work', critical: 'Critical' };

const W = { cgpa: 25, attendance: 20, mock: 25, skills: 15, achievements: 10, internship: 5 };

function ScoreGauge({ label, score, weight, color = 'bg-blue-500' }) {
  return (
    <div className="bg-white rounded-xl border p-4">
      <div className="flex justify-between items-baseline mb-2">
        <p className="text-xs text-gray-500">{label}</p>
        <span className="text-xs text-gray-400">Weight: {weight}%</span>
      </div>
      <p className="text-3xl font-bold text-gray-800 mb-2">{score}<span className="text-sm text-gray-400">/100</span></p>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${score}%` }}/>
      </div>
    </div>
  );
}

export default function PlacementReadiness() {
  const { user } = useAuth();
  const [myData, setMyData] = useState(null);
  const [batchData, setBatchData] = useState([]);
  const [overview, setOverview] = useState(null);
  const [tab, setTab] = useState('my');
  const [filterDept, setFilterDept] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = ['admin','registrar','hod','placement','faculty'].includes(user.role);

  useEffect(() => { loadMy(); if (isAdmin) { loadOverview(); loadBatch(); } }, []);

  async function loadMy() {
    try { const r = await api.get('/placement-readiness/my'); setMyData(r.data); }
    catch { /* silent */ }
  }

  async function loadOverview() {
    try { const r = await api.get('/placement-readiness/overview'); setOverview(r.data); }
    catch { /* silent */ }
  }

  async function loadBatch(recompute = false) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterDept) params.set('department', filterDept);
      if (recompute) params.set('recompute', '1');
      const r = await api.get(`/placement-readiness/batch?${params}`);
      setBatchData(r.data);
    } catch { toast.error('Failed to load batch data'); }
    finally { setLoading(false); }
  }

  async function recompute() {
    setLoading(true);
    try {
      await loadMy();
      if (isAdmin) await loadBatch(true);
      toast.success('Scores recomputed.');
    } finally { setLoading(false); }
  }

  const depts = [...new Set(batchData.map(s => s.department).filter(Boolean))].sort();

  const tabs = isAdmin ? ['my','batch','overview'] : ['my'];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Placement Readiness Index</h1>
          <p className="text-sm text-gray-500 mt-1">Composite score across CGPA, attendance, mock interviews, skills, achievements & internships</p>
        </div>
        <button onClick={recompute} disabled={loading} className="border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50 flex items-center gap-1 disabled:opacity-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''}/> Recompute
        </button>
      </div>

      {isAdmin && (
        <div className="flex gap-2 border-b">
          {tabs.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {t === 'my' ? 'My Score' : t === 'batch' ? 'Batch View' : 'Overview'}
            </button>
          ))}
        </div>
      )}

      {/* My Score */}
      {tab === 'my' && myData && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80 mb-1">Your Placement Readiness Score</p>
                <p className="text-6xl font-black">{myData.overall_pct}<span className="text-2xl opacity-70">%</span></p>
                <span className={`mt-2 inline-block px-3 py-1 rounded-full text-sm font-semibold ${LEVEL_COLORS[myData.level]}`}>
                  {LEVEL_LABELS[myData.level]}
                </span>
              </div>
              <div className="text-right opacity-70">
                <div className="w-28 h-28 relative">
                  <svg viewBox="0 0 36 36" className="transform -rotate-90 w-28 h-28">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3"/>
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="white" strokeWidth="3"
                      strokeDasharray={`${myData.overall_pct} ${100 - myData.overall_pct}`}
                      strokeLinecap="round"/>
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-white font-bold text-lg">
                    {myData.overall_pct}%
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <ScoreGauge label="CGPA / Academics" score={myData.cgpa_score} weight={W.cgpa} color="bg-blue-500"/>
            <ScoreGauge label="Attendance" score={myData.attendance_score} weight={W.attendance} color="bg-green-500"/>
            <ScoreGauge label="Mock Interviews" score={myData.mock_score} weight={W.mock} color="bg-purple-500"/>
            <ScoreGauge label="Skills & Certs" score={myData.skills_score} weight={W.skills} color="bg-yellow-500"/>
            <ScoreGauge label="Achievements" score={myData.achievement_score} weight={W.achievements} color="bg-pink-500"/>
            <ScoreGauge label="Internship" score={myData.internship_score} weight={W.internship} color="bg-indigo-500"/>
          </div>

          <div className="bg-blue-50 rounded-xl p-4 text-sm text-blue-700">
            <strong>How is this calculated?</strong> Your score is a weighted composite: Academics ({W.cgpa}%) + Attendance ({W.attendance}%) + Mock Interviews ({W.mock}%) + Skills ({W.skills}%) + Achievements ({W.achievements}%) + Internship ({W.internship}%).
          </div>

          {myData.level === 'critical' && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
              <strong>Action Required:</strong> Your placement readiness is critical. Focus on improving attendance, completing certifications, and attending mock interview sessions.
            </div>
          )}
          {myData.level === 'needs_work' && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm text-yellow-700">
              <strong>Keep improving:</strong> You're making progress. Prioritize areas with the most weight — academics, attendance, and mock interview scores.
            </div>
          )}
        </div>
      )}

      {/* Batch View */}
      {tab === 'batch' && isAdmin && (
        <div className="space-y-4">
          <div className="flex gap-3 items-center">
            <select value={filterDept} onChange={e => { setFilterDept(e.target.value); }} className="border rounded-lg px-3 py-1.5 text-sm text-gray-600">
              <option value="">All Departments</option>
              {depts.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <button onClick={() => loadBatch(false)} className="text-sm text-blue-600 hover:underline">Filter</button>
            <button onClick={() => loadBatch(true)} disabled={loading} className="text-sm text-gray-500 hover:underline flex items-center gap-1">
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''}/> Recompute All
            </button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Rank</th>
                  <th className="px-4 py-3 text-left">Student</th>
                  <th className="px-4 py-3 text-left">Dept</th>
                  <th className="px-4 py-3 text-center">Score</th>
                  <th className="px-4 py-3 text-center">Academic</th>
                  <th className="px-4 py-3 text-center">Attend.</th>
                  <th className="px-4 py-3 text-center">Mock</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {batchData.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-8 text-gray-400">{loading ? 'Loading...' : 'No data.'}</td></tr>
                ) : batchData.map(s => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-400 font-mono">#{s.rank}</td>
                    <td className="px-4 py-3 font-medium">{s.name}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">{s.department || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex flex-col items-center">
                        <span className="text-lg font-bold text-gray-800">{s.overall_score}%</span>
                        <div className="w-16 h-1 bg-gray-100 rounded-full mt-1">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${s.overall_score}%` }}/>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-xs">{s.cgpa_score}%</td>
                    <td className="px-4 py-3 text-center text-xs">{s.attendance_score}%</td>
                    <td className="px-4 py-3 text-center text-xs">{s.mock_score}%</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${LEVEL_COLORS[s.level] || 'bg-gray-100 text-gray-600'}`}>
                        {LEVEL_LABELS[s.level] || s.level}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Overview */}
      {tab === 'overview' && isAdmin && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border p-4 text-center">
              <p className="text-xs text-gray-500">Total Students</p>
              <p className="text-3xl font-bold text-blue-600">{overview.total}</p>
            </div>
            <div className="bg-white rounded-xl border p-4 text-center">
              <p className="text-xs text-gray-500">Avg Score</p>
              <p className="text-3xl font-bold text-green-600">{overview.avgScore}%</p>
            </div>
            {overview.byLevel.map(l => (
              <div key={l.level} className={`rounded-xl border p-4 text-center ${LEVEL_COLORS[l.level]}`}>
                <p className="text-xs">{LEVEL_LABELS[l.level] || l.level}</p>
                <p className="text-3xl font-bold">{l.cnt}</p>
              </div>
            ))}
          </div>

          {overview.topStudents.length > 0 && (
            <div className="bg-white rounded-xl border p-5">
              <h3 className="font-semibold text-gray-700 mb-4 flex items-center gap-2"><TrendingUp size={16}/> Top 10 Students</h3>
              <div className="space-y-3">
                {overview.topStudents.map((s, idx) => (
                  <div key={s.student_id} className="flex items-center gap-3">
                    <span className="text-sm font-bold text-gray-400 w-6">#{idx+1}</span>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="text-sm font-medium text-gray-800">{s.name}</span>
                        <span className="text-sm font-bold text-gray-700">{s.overall_score}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: `${s.overall_score}%` }}/>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{s.department}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${LEVEL_COLORS[s.level]}`}>{LEVEL_LABELS[s.level]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
