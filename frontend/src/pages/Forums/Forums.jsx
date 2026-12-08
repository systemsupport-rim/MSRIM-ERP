import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { MessageSquare, Pin, Plus, X, ArrowLeft, Send } from 'lucide-react';

export default function Forums() {
  const { user } = useAuth();
  const canModerate = ['admin', 'hod', 'faculty'].includes(user.role);

  const [threads, setThreads] = useState([]);
  const [stats, setStats] = useState(null);
  const [courses, setCourses] = useState([]);
  const [filterCourse, setFilterCourse] = useState('');
  const [selected, setSelected] = useState(null); // thread detail
  const [replyBody, setReplyBody] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', course_id: '' });

  useEffect(() => { loadAll(); }, [filterCourse]);

  async function loadAll() {
    try {
      const params = filterCourse ? `?course_id=${filterCourse}` : '';
      const [th, st, co] = await Promise.all([
        api.get(`/forums${params}`),
        api.get('/forums/stats'),
        api.get('/courses'),
      ]);
      setThreads(th.data);
      setStats(st.data);
      setCourses(co.data);
    } catch { /* silent */ }
  }

  async function openThread(id) {
    try {
      const r = await api.get(`/forums/${id}`);
      setSelected(r.data);
    } catch (e) { toast.error(e.response?.data?.error || 'Failed to load thread'); }
  }

  async function handleReply() {
    if (!replyBody.trim()) return;
    try {
      await api.post(`/forums/${selected.id}/reply`, { body: replyBody });
      toast.success('Reply added.');
      setReplyBody('');
      openThread(selected.id);
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleCreate() {
    if (!form.title || !form.body) return toast.error('Title and body are required.');
    try {
      await api.post('/forums', form);
      toast.success('Thread created.');
      setShowNew(false);
      setForm({ title: '', body: '', course_id: '' });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this thread?')) return;
    try {
      await api.delete(`/forums/${id}`);
      toast.success('Thread deleted.');
      setSelected(null);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handlePin(id) {
    try {
      const r = await api.put(`/forums/${id}/pin`);
      toast.success(r.data.message);
      if (selected?.id === id) setSelected(s => ({ ...s, pinned: r.data.pinned }));
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  if (selected) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setSelected(null)} className="btn-primary flex items-center gap-1 text-sm">
            <ArrowLeft size={16} /> Back
          </button>
          <h1 className="text-2xl font-bold flex-1">{selected.title}</h1>
          {selected.pinned === 1 && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 flex items-center gap-1"><Pin size={10} /> Pinned</span>}
          {canModerate && <button onClick={() => handlePin(selected.id)} className="text-sm text-gray-500 hover:text-msrim-blue">{selected.pinned ? 'Unpin' : 'Pin'}</button>}
          {(canModerate || selected.author_id === user.id) && <button onClick={() => handleDelete(selected.id)} className="text-sm text-red-500 hover:text-red-700">Delete</button>}
        </div>
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <span className="font-semibold text-msrim-blue">{selected.author_name}</span>
            {selected.course_name && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">{selected.course_name}</span>}
            <span className="text-xs text-gray-400">{new Date(selected.created_at).toLocaleDateString()}</span>
          </div>
          <p className="text-gray-700 whitespace-pre-wrap">{selected.body}</p>
        </div>
        <h2 className="font-semibold text-lg">Replies ({selected.replies?.length || 0})</h2>
        <div className="space-y-3">
          {(selected.replies || []).map(r => (
            <div key={r.id} className="card">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-sm">{r.author_name}</span>
                <span className="text-xs text-gray-400">{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <p className="text-gray-700 text-sm whitespace-pre-wrap">{r.body}</p>
            </div>
          ))}
        </div>
        <div className="card flex gap-3 items-start">
          <textarea
            className="input flex-1 resize-none"
            rows={3}
            placeholder="Write a reply..."
            value={replyBody}
            onChange={e => setReplyBody(e.target.value)}
          />
          <button className="btn-primary flex items-center gap-1" onClick={handleReply}><Send size={15} />Reply</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Discussion Forums</h1>
          <p className="text-gray-500 text-sm mt-1">Ask questions, share ideas, discuss topics</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowNew(true)}>
          <Plus size={16} /> New Thread
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="card"><p className="text-gray-500 text-sm">Total Threads</p><p className="text-3xl font-bold text-msrim-blue">{stats.threads}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Total Replies</p><p className="text-3xl font-bold text-msrim-blue">{stats.replies}</p></div>
          <div className="card"><p className="text-gray-500 text-sm">Active Today</p><p className="text-3xl font-bold text-msrim-blue">{stats.activeToday}</p></div>
        </div>
      )}

      <div className="card flex items-center gap-3">
        <label className="text-sm text-gray-600 font-medium">Filter by Course:</label>
        <select className="input w-56" value={filterCourse} onChange={e => setFilterCourse(e.target.value)}>
          <option value="">All Courses</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="space-y-3">
        {threads.length === 0 && <div className="card text-center text-gray-400 py-10">No threads yet. Start the conversation!</div>}
        {threads.map(t => (
          <div key={t.id} className="card cursor-pointer hover:shadow-md transition-shadow" onClick={() => openThread(t.id)}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {t.pinned === 1 && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 flex items-center gap-1"><Pin size={10} />Pinned</span>}
                  <h3 className="font-semibold text-gray-900 truncate">{t.title}</h3>
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                  <span>by <span className="font-medium">{t.author_name}</span></span>
                  {t.course_name && <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">{t.course_name}</span>}
                  <span>{new Date(t.created_at).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 text-gray-500 text-sm shrink-0">
                <MessageSquare size={15} />
                <span>{t.reply_count}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showNew && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">New Thread</h2>
              <button onClick={() => setShowNew(false)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <input className="input w-full" placeholder="Thread title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <textarea className="input w-full resize-none" rows={4} placeholder="What's on your mind? *" value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} />
              <select className="input w-full" value={form.course_id} onChange={e => setForm(f => ({ ...f, course_id: e.target.value }))}>
                <option value="">No course (general discussion)</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button className="px-4 py-2 rounded-lg border text-gray-600" onClick={() => setShowNew(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCreate}>Post Thread</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
