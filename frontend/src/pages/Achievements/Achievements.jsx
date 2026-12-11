import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Award, Plus, CheckCircle, XCircle, Trophy } from 'lucide-react';

const CATEGORIES = ['competition','award','certification','publication','patent','sports','cultural','social_impact','other'];
const LEVELS = ['institute','inter_college','state','national','international'];
const STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-700',
  verified: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};
const LEVEL_POINTS = { institute: 1, inter_college: 2, state: 2, national: 3, international: 5 };

export default function Achievements() {
  const { user } = useAuth();
  const [tab, setTab] = useState('mine');
  const [list, setList] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [stats, setStats] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showVerify, setShowVerify] = useState(null);
  const [form, setForm] = useState({});
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  const isAdmin = ['admin','registrar','hod','placement','faculty'].includes(user.role);

  useEffect(() => { loadAll(); }, [tab, filterStatus, filterCategory]);

  async function loadAll() {
    try {
      const promises = [api.get('/achievements/stats')];
      const params = new URLSearchParams();
      if (filterStatus) params.set('status', filterStatus);
      if (filterCategory) params.set('category', filterCategory);
      promises.push(api.get(`/achievements?${params}`));
      if (tab === 'leaderboard') promises.push(api.get('/achievements/leaderboard'));
      const [st, items, lb] = await Promise.all(promises);
      setStats(st.data);
      setList(items.data);
      if (lb) setLeaderboard(lb.data);
    } catch { /* silent */ }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await api.post('/achievements', form);
      toast.success('Achievement submitted for verification.');
      setShowForm(false); setForm({}); loadAll();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  }

  async function handleVerify(id, status, rejection_reason) {
    try {
      await api.put(`/achievements/${id}/verify`, { status, rejection_reason });
      toast.success(`Achievement ${status}.`);
      setShowVerify(null); loadAll();
    } catch { toast.error('Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this achievement?')) return;
    try { await api.delete(`/achievements/${id}`); toast.success('Deleted.'); loadAll(); }
    catch { toast.error('Failed'); }
  }

  const tabs = isAdmin ? ['pending','all','leaderboard'] : ['mine','leaderboard'];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Student Achievements</h1>
          <p className="text-sm text-gray-500 mt-1">Competitions, awards, certifications, publications & more</p>
        </div>
        {user.role === 'student' && (
          <button onClick={() => { setShowForm(true); setForm({}); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2">
            <Plus size={16}/> Add Achievement
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[['Total', stats.total,'text-blue-600'],['Verified', stats.verified,'text-green-600'],['Pending', stats.pending,'text-yellow-600'],
            ['Categories', stats.byCategory?.length||0,'text-purple-600'],['Top Level', stats.byLevel?.[0]?.level||'—','text-indigo-600']].map(([l,v,c]) => (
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
            {t === 'mine' ? 'My Achievements' : t === 'pending' ? 'Pending Review' : t === 'all' ? 'All Achievements' : 'Leaderboard'}
          </button>
        ))}
      </div>

      {/* Filters */}
      {tab !== 'leaderboard' && (
        <div className="flex gap-3 flex-wrap">
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm text-gray-600">
            <option value="">All Statuses</option>
            {['pending','verified','rejected'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm text-gray-600">
            <option value="">All Categories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c.replace('_',' ')}</option>)}
          </select>
        </div>
      )}

      {/* Leaderboard */}
      {tab === 'leaderboard' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Rank</th>
                <th className="px-4 py-3 text-left">Student</th>
                <th className="px-4 py-3 text-left">Department</th>
                <th className="px-4 py-3 text-center">Achievements</th>
                <th className="px-4 py-3 text-center">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {leaderboard.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-gray-400">No verified achievements yet.</td></tr>
              ) : leaderboard.map((s, idx) => (
                <tr key={s.id} className={`hover:bg-gray-50 ${idx < 3 ? 'font-semibold' : ''}`}>
                  <td className="px-4 py-3">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx+1}`}
                  </td>
                  <td className="px-4 py-3">{s.name}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{s.department || '—'}</td>
                  <td className="px-4 py-3 text-center">{s.total}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-bold">{s.points} pts</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Achievements list */}
      {tab !== 'leaderboard' && (
        <div className="space-y-3">
          {list.length === 0 ? (
            <div className="bg-white rounded-xl border p-10 text-center text-gray-400">
              <Trophy size={40} className="mx-auto mb-3 opacity-30"/>
              <p>{tab === 'pending' ? 'No pending achievements.' : 'No achievements found.'}</p>
            </div>
          ) : list
            .filter(a => tab === 'pending' ? a.status === 'pending' : true)
            .map(a => (
            <div key={a.id} className="bg-white rounded-xl border p-5 hover:shadow-sm">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[a.status]}`}>{a.status}</span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full capitalize">{a.category.replace('_',' ')}</span>
                    {a.level && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full capitalize">{a.level.replace('_',' ')}</span>}
                  </div>
                  <h3 className="font-semibold text-gray-800">{a.title}</h3>
                  {a.event_name && <p className="text-sm text-gray-500">{a.event_name}{a.organizer ? ` — ${a.organizer}` : ''}</p>}
                  {isAdmin && a.student_name && <p className="text-xs text-blue-600 mt-1">Student: {a.student_name} ({a.department})</p>}
                  <div className="flex gap-3 mt-2 text-xs text-gray-400 flex-wrap">
                    {a.event_date && <span>Date: {a.event_date}</span>}
                    {a.position && <span>Position: {a.position}</span>}
                    {a.prize_amount && <span>Prize: ₹{Number(a.prize_amount).toLocaleString('en-IN')}</span>}
                    {a.verified_by_name && <span>Verified by: {a.verified_by_name}</span>}
                  </div>
                  {a.description && <p className="text-xs text-gray-500 mt-2">{a.description}</p>}
                  {a.rejection_reason && <p className="text-xs text-red-600 mt-1">Rejection: {a.rejection_reason}</p>}
                </div>
                <div className="flex gap-2 ml-4 flex-col items-end">
                  {isAdmin && a.status === 'pending' && (
                    <>
                      <button onClick={() => handleVerify(a.id, 'verified')} className="flex items-center gap-1 bg-green-600 text-white px-2 py-1 rounded-lg text-xs hover:bg-green-700">
                        <CheckCircle size={12}/> Verify
                      </button>
                      <button onClick={() => setShowVerify(a)} className="flex items-center gap-1 bg-red-50 text-red-600 border border-red-200 px-2 py-1 rounded-lg text-xs hover:bg-red-100">
                        <XCircle size={12}/> Reject
                      </button>
                    </>
                  )}
                  {(a.student_id === user.id || ['admin','registrar'].includes(user.role)) && a.status === 'pending' && (
                    <button onClick={() => handleDelete(a.id)} className="text-xs text-gray-400 hover:text-red-500">Delete</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Achievement Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold flex items-center gap-2"><Award size={18}/> Add Achievement</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Category *</label>
              <select value={form.category||''} onChange={e => setForm(f=>({...f,category:e.target.value}))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                <option value="">Select Category</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.replace('_',' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Achievement Title *</label>
              <input value={form.title||''} onChange={e => setForm(f=>({...f,title:e.target.value}))} required placeholder="e.g. 1st place in National Case Competition" className="w-full border rounded-lg px-3 py-2 text-sm"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Event Name</label>
                <input value={form.event_name||''} onChange={e => setForm(f=>({...f,event_name:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Organizer</label>
                <input value={form.organizer||''} onChange={e => setForm(f=>({...f,organizer:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Event Date</label>
                <input type="date" value={form.event_date||''} onChange={e => setForm(f=>({...f,event_date:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Level</label>
                <select value={form.level||''} onChange={e => setForm(f=>({...f,level:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="">Select Level</option>
                  {LEVELS.map(l => <option key={l} value={l}>{l.replace('_',' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Position / Rank</label>
                <input value={form.position||''} onChange={e => setForm(f=>({...f,position:e.target.value}))} placeholder="e.g. 1st Place" className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Prize Amount (₹)</label>
                <input type="number" min="0" value={form.prize_amount||''} onChange={e => setForm(f=>({...f,prize_amount:e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Description</label>
              <textarea value={form.description||''} onChange={e => setForm(f=>({...f,description:e.target.value}))} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm resize-none"/>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Evidence / Proof Description</label>
              <textarea value={form.evidence_description||''} onChange={e => setForm(f=>({...f,evidence_description:e.target.value}))} rows={2} placeholder="Describe certificates, links, etc." className="w-full border rounded-lg px-3 py-2 text-sm resize-none"/>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Submit for Verification</button>
              <button type="button" onClick={() => setShowForm(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {showVerify && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-red-600">Reject Achievement</h2>
            <p className="text-sm text-gray-600">{showVerify.title}</p>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Rejection Reason</label>
              <textarea id="reject-reason" rows={3} className="w-full border rounded-lg px-3 py-2 text-sm resize-none" placeholder="Explain the reason..."/>
            </div>
            <div className="flex gap-3">
              <button onClick={() => handleVerify(showVerify.id, 'rejected', document.getElementById('reject-reason').value)} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700">Reject</button>
              <button onClick={() => setShowVerify(null)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
