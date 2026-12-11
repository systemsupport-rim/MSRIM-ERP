import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Users, Plus, X, Shield, Pencil } from 'lucide-react';

const TYPE_COLORS = {
  academic: 'bg-blue-100 text-blue-700',
  cultural: 'bg-purple-100 text-purple-700',
  sports: 'bg-green-100 text-green-700',
  technical: 'bg-orange-100 text-orange-700',
  social: 'bg-pink-100 text-pink-700',
  general: 'bg-gray-100 text-gray-700',
};
const ROLE_COLORS = {
  president: 'bg-red-100 text-red-700',
  secretary: 'bg-blue-100 text-blue-700',
  treasurer: 'bg-yellow-100 text-yellow-700',
  member: 'bg-gray-100 text-gray-700',
};
const CLUB_TYPES = ['academic', 'cultural', 'sports', 'technical', 'social', 'general'];

export default function Clubs() {
  const { user } = useAuth();
  const canManage = ['admin', 'registrar', 'hod'].includes(user.role);
  const isStudent = user.role === 'student';

  const [tab, setTab] = useState('all');
  const [clubs, setClubs] = useState([]);
  const [myClubIds, setMyClubIds] = useState(new Set());
  const [stats, setStats] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [membersModal, setMembersModal] = useState(null); // { club, members }
  const [faculty, setFaculty] = useState([]);
  const [form, setForm] = useState({ name: '', type: 'general', description: '', faculty_advisor_id: '', established_year: '' });

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const promises = [api.get('/clubs'), api.get('/clubs/stats')];
      if (isStudent) promises.push(api.get('/clubs/my-memberships'));
      const [cl, st, ...rest] = await Promise.all(promises);
      setClubs(cl.data);
      setStats(st.data);
      if (isStudent && rest[0]) {
        setMyClubIds(new Set(rest[0].data.map(r => r.club_id)));
      }
    } catch { /* silent */ }
  }

  async function loadFaculty() {
    if (faculty.length) return;
    try {
      const r = await api.get('/faculty');
      setFaculty(r.data);
    } catch { /* skip */ }
  }

  async function handleJoin(clubId) {
    try {
      await api.post(`/clubs/${clubId}/join`);
      toast.success('Joined club!');
      setMyClubIds(s => new Set([...s, clubId]));
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleLeave(clubId) {
    if (!confirm('Leave this club?')) return;
    try {
      await api.delete(`/clubs/${clubId}/leave`);
      toast.success('Left club.');
      setMyClubIds(s => { const n = new Set(s); n.delete(clubId); return n; });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCreate() {
    if (!form.name || !form.type) return toast.error('Name and type are required.');
    try {
      await api.post('/clubs', form);
      toast.success('Club created.');
      setShowAdd(false);
      setForm({ name: '', type: 'general', description: '', faculty_advisor_id: '', established_year: '' });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this club?')) return;
    try {
      await api.delete(`/clubs/${id}`);
      toast.success('Club deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function openMembers(club) {
    try {
      const r = await api.get(`/clubs/${club.id}/members`);
      setMembersModal({ club, members: r.data });
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const myClubs = clubs.filter(c => myClubIds.has(c.id));
  const displayClubs = tab === 'mine' ? myClubs : clubs;

  const tabs = [
    { id: 'all', label: 'All Clubs' },
    ...(isStudent ? [{ id: 'mine', label: 'My Clubs' }] : []),
    ...(canManage ? [{ id: 'manage', label: 'Manage' }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Clubs & Societies</h1>
          <p className="text-gray-500 text-sm mt-1">Student clubs, societies and extracurricular groups</p>
        </div>
        {canManage && (
          <button className="btn-primary flex items-center gap-2" onClick={() => { loadFaculty(); setShowAdd(true); }}>
            <Plus size={16} /> New Club
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Clubs</p><p className="text-3xl font-bold text-msrim-blue">{stats.total}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Active Clubs</p><p className="text-3xl font-bold text-msrim-blue">{stats.active}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Total Members</p><p className="text-3xl font-bold text-msrim-blue">{stats.members}</p></div>
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'manage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayClubs.length === 0 && <div className="col-span-3 card text-center text-gray-400 py-10">No clubs found.</div>}
          {displayClubs.map(c => {
            const joined = myClubIds.has(c.id);
            return (
              <div key={c.id} className="card flex flex-col gap-3">
                <div className="flex items-start justify-between">
                  <h3 className="font-semibold text-gray-900">{c.name}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[c.type] || TYPE_COLORS.general}`}>{c.type}</span>
                </div>
                {c.description && <p className="text-sm text-gray-500 line-clamp-2">{c.description}</p>}
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <Users size={13} />
                  <span>{c.member_count} members</span>
                  {c.faculty_advisor_name && <><span>·</span><span>Advisor: {c.faculty_advisor_name}</span></>}
                  {c.established_year && <><span>·</span><span>Est. {c.established_year}</span></>}
                </div>
                {isStudent && (
                  <button
                    onClick={() => joined ? handleLeave(c.id) : handleJoin(c.id)}
                    className={`text-sm font-medium px-3 py-1.5 rounded-lg border transition-colors ${joined ? 'border-red-300 text-red-600 hover:bg-red-50' : 'border-msrim-blue text-msrim-blue hover:bg-blue-50'}`}>
                    {joined ? 'Leave' : 'Join'}
                  </button>
                )}
                {tab === 'mine' && (
                  <span className={`self-start px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS.member}`}>member</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'manage' && canManage && (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                {['Name', 'Type', 'Members', 'Advisor', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {clubs.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[c.type] || TYPE_COLORS.general}`}>{c.type}</span></td>
                  <td className="px-4 py-3">{c.member_count}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{c.faculty_advisor_name || '—'}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>{c.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 items-center">
                      <button onClick={() => openMembers(c)} className="text-xs text-blue-600 hover:underline flex items-center gap-1"><Shield size={12} />Members</button>
                      <button onClick={() => { loadFaculty(); setEditItem(c); }} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(c.id)} className="text-xs text-red-500 hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Create New Club</h2>
              <button onClick={() => setShowAdd(false)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <input className="input w-full" placeholder="Club name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              <select className="input w-full" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                {CLUB_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
              <textarea className="input w-full resize-none" rows={3} placeholder="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              <select className="input w-full" value={form.faculty_advisor_id} onChange={e => setForm(f => ({ ...f, faculty_advisor_id: e.target.value }))}>
                <option value="">Select Faculty Advisor</option>
                {faculty.map(f => <option key={f.id} value={f.user_id}>{f.name}</option>)}
              </select>
              <input className="input w-full" placeholder="Established Year (e.g. 2015)" value={form.established_year} onChange={e => setForm(f => ({ ...f, established_year: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button className="px-4 py-2 rounded-lg border text-gray-600" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCreate}>Create Club</button>
            </div>
          </div>
        </div>
      )}

      {editItem && (
        <EditClubModal club={editItem} faculty={faculty} onClose={() => { setEditItem(null); loadAll(); }} />
      )}

      {membersModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{membersModal.club.name} — Members</h2>
              <button onClick={() => setMembersModal(null)}><X size={20} /></button>
            </div>
            {membersModal.members.length === 0 ? (
              <p className="text-gray-400 text-center py-6">No members yet.</p>
            ) : (
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    {['Name', 'Department', 'Role', 'Joined'].map(h => (
                      <th key={h} className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {membersModal.members.map(m => (
                    <tr key={m.id}>
                      <td className="px-3 py-2 text-sm font-medium">{m.name}</td>
                      <td className="px-3 py-2 text-sm text-gray-500">{m.department || '—'}</td>
                      <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[m.role] || ROLE_COLORS.member}`}>{m.role}</span></td>
                      <td className="px-3 py-2 text-xs text-gray-400">{m.joined_at ? new Date(m.joined_at).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EditClubModal({ club, faculty, onClose }) {
  const [form, setForm] = useState({
    name: club.name || '',
    category: club.type || 'general',
    description: club.description || '',
    faculty_advisor_id: club.faculty_advisor_id || '',
    meeting_schedule: club.meeting_schedule || '',
  });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put(`/clubs/${club.id}`, form);
      toast.success('Club updated!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to update club'); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Edit Club</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Club Name *</label>
            <input required className="input w-full" value={form.name} onChange={e => set('name', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Category</label>
            <select className="input w-full" value={form.category} onChange={e => set('category', e.target.value)}>
              {CLUB_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea className="input w-full resize-none" rows={3} value={form.description} onChange={e => set('description', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Faculty Advisor</label>
            <select className="input w-full" value={form.faculty_advisor_id} onChange={e => set('faculty_advisor_id', e.target.value)}>
              <option value="">Select Faculty Advisor</option>
              {faculty.map(f => <option key={f.id} value={f.user_id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Meeting Schedule</label>
            <input className="input w-full" placeholder="e.g. Every Friday 4pm" value={form.meeting_schedule} onChange={e => set('meeting_schedule', e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="px-4 py-2 rounded-lg border text-gray-600" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
