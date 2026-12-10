import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Calendar, Plus, Users, CheckSquare, FileText, Clock } from 'lucide-react';

const TYPES = ['board', 'iqac', 'departmental', 'committee', 'general', 'emergency'];
const STATUSES = ['scheduled', 'ongoing', 'completed', 'cancelled'];
const STATUS_COLORS = {
  scheduled: 'bg-blue-100 text-blue-700',
  ongoing: 'bg-green-100 text-green-700',
  completed: 'bg-gray-100 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function Meetings() {
  const { user } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [showMOM, setShowMOM] = useState(false);
  const [form, setForm] = useState({});
  const [actionText, setActionText] = useState('');
  const [actionAssignee, setActionAssignee] = useState('');
  const [actionDue, setActionDue] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const isAdmin = ['admin', 'registrar', 'hod'].includes(user.role);

  useEffect(() => { loadAll(); }, [filterStatus]);

  async function loadAll() {
    try {
      const [m, s] = await Promise.all([
        api.get(`/meetings?${filterStatus ? `status=${filterStatus}` : ''}`),
        api.get('/meetings/stats'),
      ]);
      setMeetings(m.data);
      setStats(s.data);
    } catch { /* silent */ }
  }

  async function openMeeting(m) {
    setSelected(m);
    try {
      const r = await api.get(`/meetings/${m.id}`);
      setDetail(r.data);
    } catch { /* silent */ }
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.post('/meetings', form);
      toast.success('Meeting created.');
      setShowNew(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleStatusChange(id, status) {
    try {
      await api.put(`/meetings/${id}`, { status });
      toast.success('Status updated.');
      loadAll();
      if (selected?.id === id) openMeeting({ id });
    } catch { toast.error('Failed'); }
  }

  async function handleSaveMOM(e) {
    e.preventDefault();
    try {
      await api.put(`/meetings/${selected.id}`, { minutes: form.minutes, status: 'completed' });
      toast.success('MOM saved and meeting marked completed.');
      setShowMOM(false);
      loadAll();
      openMeeting(selected);
    } catch { toast.error('Failed'); }
  }

  async function handleAddAction(e) {
    e.preventDefault();
    try {
      await api.post(`/meetings/${selected.id}/actions`, { action: actionText, assigned_to_name: actionAssignee, due_date: actionDue });
      toast.success('Action item added.');
      setActionText(''); setActionAssignee(''); setActionDue('');
      openMeeting(selected);
    } catch { toast.error('Failed'); }
  }

  async function handleActionStatus(aid, status) {
    try {
      await api.put(`/meetings/actions/${aid}`, { status });
      toast.success('Updated.');
      openMeeting(selected);
      loadAll();
    } catch { toast.error('Failed'); }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Meetings & MOM</h1>
          <p className="text-sm text-gray-500 mt-1">Committee meetings, agendas and minutes of meetings</p>
        </div>
        {isAdmin && (
          <button onClick={() => { setForm({}); setShowNew(true); }} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            <Plus size={16} /> New Meeting
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Meetings', value: stats.total, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Upcoming', value: stats.upcoming, color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Completed', value: stats.completed, color: 'text-gray-600', bg: 'bg-gray-50' },
            { label: 'Open Actions', value: stats.openActions, color: 'text-orange-600', bg: 'bg-orange-50' },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className={`${bg} rounded-xl p-4`}>
              <p className="text-xs text-gray-500">{label}</p>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-4">
        {/* List */}
        <div className="w-80 space-y-2">
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
          </select>
          <div className="space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto">
            {meetings.length === 0 ? (
              <div className="bg-white rounded-xl border p-6 text-center text-gray-400 text-sm">No meetings found.</div>
            ) : meetings.map(m => (
              <div key={m.id} onClick={() => openMeeting(m)}
                className={`bg-white rounded-xl border p-4 cursor-pointer hover:border-blue-300 transition-colors ${selected?.id === m.id ? 'border-blue-500 shadow-sm' : ''}`}>
                <div className="flex items-start justify-between">
                  <p className="font-medium text-gray-800 text-sm">{m.title}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ml-2 flex-shrink-0 ${STATUS_COLORS[m.status]}`}>{m.status}</span>
                </div>
                {m.committee && <p className="text-xs text-gray-500 mt-1">{m.committee}</p>}
                <p className="text-xs text-gray-400 mt-1 flex items-center gap-1"><Clock size={12} /> {new Date(m.scheduled_at).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Detail */}
        <div className="flex-1 bg-white rounded-xl border shadow-sm">
          {!detail ? (
            <div className="h-full flex items-center justify-center text-gray-300">
              <div className="text-center"><Calendar size={48} className="mx-auto mb-3 opacity-30" /><p>Select a meeting</p></div>
            </div>
          ) : (
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">{detail.meeting.title}</h2>
                  {detail.meeting.committee && <p className="text-sm text-gray-500 mt-1">{detail.meeting.committee}</p>}
                  <div className="flex gap-3 mt-2 text-sm text-gray-500">
                    <span>{new Date(detail.meeting.scheduled_at).toLocaleString()}</span>
                    {detail.meeting.venue && <span>· {detail.meeting.venue}</span>}
                    <span>· Organized by {detail.meeting.organizer_name || 'Admin'}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {isAdmin && detail.meeting.status !== 'completed' && (
                    <>
                      <button onClick={() => { setForm({ minutes: detail.meeting.minutes || '' }); setShowMOM(true); }}
                        className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700">
                        <FileText size={14} /> Add MOM
                      </button>
                      {detail.meeting.status === 'scheduled' && (
                        <button onClick={() => handleStatusChange(detail.meeting.id, 'ongoing')}
                          className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-blue-700">Start</button>
                      )}
                    </>
                  )}
                  <span className={`px-3 py-1.5 rounded-lg text-xs font-medium ${STATUS_COLORS[detail.meeting.status]}`}>{detail.meeting.status}</span>
                </div>
              </div>

              {detail.meeting.agenda && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Agenda</h3>
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-700 whitespace-pre-wrap">{detail.meeting.agenda}</div>
                </div>
              )}

              {detail.meeting.minutes && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Minutes of Meeting</h3>
                  <div className="bg-blue-50 rounded-lg p-3 text-sm text-gray-700 whitespace-pre-wrap">{detail.meeting.minutes}</div>
                </div>
              )}

              {/* Action Items */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><CheckSquare size={16} /> Action Items</h3>
                {detail.actions.length === 0 ? <p className="text-sm text-gray-400">No action items.</p> : (
                  <div className="space-y-2">
                    {detail.actions.map(a => (
                      <div key={a.id} className="flex items-center gap-3 bg-gray-50 rounded-lg p-3">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-800">{a.action}</p>
                          <p className="text-xs text-gray-500">Assigned to: {a.assigned_to_name || '—'} {a.due_date && `· Due: ${a.due_date}`}</p>
                        </div>
                        <select value={a.status} onChange={e => handleActionStatus(a.id, e.target.value)}
                          className={`text-xs border rounded-lg px-2 py-1 ${a.status === 'completed' ? 'text-green-700 bg-green-50 border-green-200' : a.status === 'open' ? 'text-orange-700 bg-orange-50 border-orange-200' : 'text-gray-700'}`}>
                          {['open', 'in_progress', 'completed', 'deferred'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
                {isAdmin && (
                  <form onSubmit={handleAddAction} className="flex gap-2 mt-3">
                    <input value={actionText} onChange={e => setActionText(e.target.value)} required placeholder="Action item..." className="flex-1 border rounded-lg px-3 py-1.5 text-sm" />
                    <input value={actionAssignee} onChange={e => setActionAssignee(e.target.value)} placeholder="Assignee" className="w-32 border rounded-lg px-3 py-1.5 text-sm" />
                    <input type="date" value={actionDue} onChange={e => setActionDue(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm" />
                    <button type="submit" className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-blue-700">Add</button>
                  </form>
                )}
              </div>

              {/* Attendees */}
              {detail.attendees.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><Users size={16} /> Attendees ({detail.attendees.length})</h3>
                  <div className="flex flex-wrap gap-2">
                    {detail.attendees.map(a => (
                      <div key={a.id} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${a.attendance_status === 'attended' ? 'bg-green-100 text-green-700' : a.attendance_status === 'absent' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                        {a.user_name || a.name} {a.designation ? `(${a.designation})` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* New Meeting Modal */}
      {showNew && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Schedule New Meeting</h2>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Title *</label>
              <input value={form.title || ''} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Committee / Group</label>
                <input value={form.committee || ''} onChange={e => setForm(f => ({ ...f, committee: e.target.value }))} placeholder="e.g. IQAC, BoS" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Type</label>
                <select value={form.meeting_type || 'general'} onChange={e => setForm(f => ({ ...f, meeting_type: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                  {TYPES.map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Date & Time *</label>
                <input type="datetime-local" value={form.scheduled_at || ''} onChange={e => setForm(f => ({ ...f, scheduled_at: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Venue</label>
                <input value={form.venue || ''} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} placeholder="Room / Online" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Agenda</label>
              <textarea value={form.agenda || ''} onChange={e => setForm(f => ({ ...f, agenda: e.target.value }))} rows={4} placeholder="Meeting agenda..." className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Create Meeting</button>
              <button type="button" onClick={() => setShowNew(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* MOM Modal */}
      {showMOM && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleSaveMOM} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Minutes of Meeting</h2>
            <textarea value={form.minutes || ''} onChange={e => setForm(f => ({ ...f, minutes: e.target.value }))} rows={12} placeholder="Enter minutes of meeting..." className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700">Save MOM & Complete</button>
              <button type="button" onClick={() => setShowMOM(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
