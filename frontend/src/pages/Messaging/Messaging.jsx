import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Mail, Send, Inbox, Trash2, Plus, Search, Reply } from 'lucide-react';

export default function Messaging() {
  const { user } = useAuth();
  const [tab, setTab] = useState('inbox');
  const [inbox, setInbox] = useState([]);
  const [sent, setSent] = useState([]);
  const [selected, setSelected] = useState(null);
  const [thread, setThread] = useState(null);
  const [users, setUsers] = useState([]);
  const [showCompose, setShowCompose] = useState(false);
  const [form, setForm] = useState({ recipient_id: '', subject: '', body: '' });
  const [replyBody, setReplyBody] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [unread, setUnread] = useState(0);

  useEffect(() => { loadAll(); }, []);
  useEffect(() => { if (userSearch.length > 1) searchUsers(); }, [userSearch]);

  async function loadAll() {
    try {
      const [i, s, u] = await Promise.all([
        api.get('/messaging/inbox'),
        api.get('/messaging/sent'),
        api.get('/messaging/unread-count'),
      ]);
      setInbox(i.data);
      setSent(s.data);
      setUnread(u.data.count);
    } catch { /* silent */ }
  }

  async function openMessage(msg) {
    setSelected(msg);
    try {
      const r = await api.get(`/messaging/thread/${msg.id}`);
      setThread(r.data);
      loadAll();
    } catch { /* silent */ }
  }

  async function searchUsers() {
    try {
      const r = await api.get(`/messaging/users?q=${userSearch}`);
      setUsers(r.data);
    } catch { /* silent */ }
  }

  async function handleSend(e) {
    e.preventDefault();
    try {
      await api.post('/messaging/send', form);
      toast.success('Message sent!');
      setShowCompose(false);
      setForm({ recipient_id: '', subject: '', body: '' });
      setUsers([]);
      setUserSearch('');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed to send'); }
  }

  async function handleReply() {
    if (!replyBody.trim()) return;
    try {
      const other = thread.root.sender_id === user.id ? thread.root.recipient_id : thread.root.sender_id;
      await api.post('/messaging/send', { recipient_id: other, subject: `Re: ${thread.root.subject || '(no subject)'}`, body: replyBody, parent_id: thread.root.id });
      toast.success('Reply sent!');
      setReplyBody('');
      openMessage(selected);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDelete(msg) {
    try {
      await api.delete(`/messaging/${msg.id}`);
      toast.success('Deleted.');
      setSelected(null);
      setThread(null);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const list = tab === 'inbox' ? inbox : sent;

  return (
    <div className="p-6 h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Internal Messaging</h1>
          <p className="text-sm text-gray-500 mt-1">Secure internal communication across all roles</p>
        </div>
        <button onClick={() => { setShowCompose(true); setForm({ recipient_id: '', subject: '', body: '' }); setUsers([]); setUserSearch(''); }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
          <Plus size={16} /> Compose
        </button>
      </div>

      <div className="flex gap-4 h-[calc(100vh-220px)]">
        {/* Left panel */}
        <div className="w-72 flex flex-col bg-white rounded-xl shadow-sm border">
          <div className="flex border-b">
            <button onClick={() => { setTab('inbox'); setSelected(null); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${tab === 'inbox' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>
              <Inbox size={16} /> Inbox {unread > 0 && <span className="bg-red-500 text-white text-xs px-1.5 rounded-full">{unread}</span>}
            </button>
            <button onClick={() => { setTab('sent'); setSelected(null); }}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${tab === 'sent' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>
              <Send size={16} /> Sent
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y">
            {list.length === 0 ? (
              <div className="p-6 text-center text-gray-400 text-sm">No messages.</div>
            ) : list.map(msg => (
              <div key={msg.id} onClick={() => openMessage(msg)}
                className={`p-3 cursor-pointer hover:bg-blue-50 transition-colors ${selected?.id === msg.id ? 'bg-blue-50' : ''} ${!msg.is_read && tab === 'inbox' ? 'bg-blue-50/50' : ''}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-sm font-medium truncate ${!msg.is_read && tab === 'inbox' ? 'text-blue-700' : 'text-gray-700'}`}>
                    {tab === 'inbox' ? msg.sender_name : msg.recipient_name}
                  </span>
                  <span className="text-xs text-gray-400">{new Date(msg.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-xs text-gray-600 font-medium truncate">{msg.subject || '(no subject)'}</p>
                <p className="text-xs text-gray-400 truncate">{msg.body.substring(0, 60)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right panel */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border flex flex-col">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center text-gray-300">
              <div className="text-center">
                <Mail size={48} className="mx-auto mb-3 opacity-30" />
                <p>Select a message to read</p>
              </div>
            </div>
          ) : thread ? (
            <div className="flex flex-col h-full">
              <div className="p-4 border-b flex items-start justify-between">
                <div>
                  <h2 className="font-semibold text-gray-800">{thread.root.subject || '(no subject)'}</h2>
                  <p className="text-xs text-gray-400 mt-1">
                    From: <span className="text-gray-600">{thread.root.sender_name}</span> →
                    To: <span className="text-gray-600">{thread.root.recipient_name}</span> · {new Date(thread.root.created_at).toLocaleString()}
                  </p>
                </div>
                <button onClick={() => handleDelete(selected)} className="text-gray-400 hover:text-red-500 transition-colors p-1">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{thread.root.body}</p>
                </div>
                {thread.replies.map(r => (
                  <div key={r.id} className={`rounded-xl p-4 ${r.sender_id === user.id ? 'bg-blue-50 ml-8' : 'bg-gray-50 mr-8'}`}>
                    <p className="text-xs text-gray-400 mb-2">{r.sender_name} · {new Date(r.created_at).toLocaleString()}</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{r.body}</p>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t flex gap-2">
                <textarea value={replyBody} onChange={e => setReplyBody(e.target.value)}
                  placeholder="Write a reply..." rows={2}
                  className="flex-1 border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-200" />
                <button onClick={handleReply} className="bg-blue-600 text-white px-4 rounded-lg text-sm hover:bg-blue-700 flex items-center gap-1">
                  <Reply size={14} /> Reply
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleSend} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><Mail size={20} /> New Message</h2>
            <div className="relative">
              <label className="block text-xs text-gray-500 mb-1">To *</label>
              <input value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search by name or email..."
                className="w-full border rounded-lg px-3 py-2 text-sm" />
              {users.length > 0 && (
                <div className="absolute z-10 w-full bg-white border rounded-lg shadow-lg mt-1 max-h-40 overflow-y-auto">
                  {users.map(u => (
                    <div key={u.id} onClick={() => { setForm(f => ({ ...f, recipient_id: u.id })); setUserSearch(u.name); setUsers([]); }}
                      className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-sm">
                      <span className="font-medium">{u.name}</span> <span className="text-gray-400 text-xs">({u.role})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Subject</label>
              <input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="Subject" className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Message *</label>
              <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} required rows={5} placeholder="Write your message..."
                className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center justify-center gap-2"><Send size={14} /> Send</button>
              <button type="button" onClick={() => setShowCompose(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
