import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Send, MessageSquare, Smartphone, Mail, Bell, Megaphone, Plus } from 'lucide-react';

const CHANNELS = [
  { value: 'sms', label: 'SMS', icon: Smartphone, color: 'bg-green-100 text-green-700' },
  { value: 'email', label: 'Email', icon: Mail, color: 'bg-blue-100 text-blue-700' },
  { value: 'whatsapp', label: 'WhatsApp', icon: MessageSquare, color: 'bg-emerald-100 text-emerald-700' },
  { value: 'app_notification', label: 'App Notification', icon: Bell, color: 'bg-purple-100 text-purple-700' },
  { value: 'notice_board', label: 'Notice Board', icon: Megaphone, color: 'bg-orange-100 text-orange-700' },
];

const GROUPS = [
  { value: 'all_students', label: 'All Students' },
  { value: 'all_faculty', label: 'All Faculty' },
  { value: 'all_staff', label: 'All Staff' },
  { value: 'all_parents', label: 'All Parents' },
  { value: 'final_year', label: 'Final Year Students' },
  { value: 'placement_eligible', label: 'Placement Eligible' },
  { value: 'fee_defaulters', label: 'Fee Defaulters' },
  { value: 'low_attendance', label: 'Low Attendance Students' },
];

const CH_COLOR = { sms: 'bg-green-100 text-green-700', email: 'bg-blue-100 text-blue-700', whatsapp: 'bg-emerald-100 text-emerald-700', app_notification: 'bg-purple-100 text-purple-700', notice_board: 'bg-orange-100 text-orange-700' };
const STATUS_COLORS = { draft: 'bg-gray-100 text-gray-600', sending: 'bg-yellow-100 text-yellow-700', sent: 'bg-green-100 text-green-700', failed: 'bg-red-100 text-red-700' };

export default function CommConsole() {
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [showCompose, setShowCompose] = useState(false);
  const [form, setForm] = useState({ channel: 'email', recipient_group: 'all_students', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const canSend = ['admin', 'registrar', 'hod', 'faculty'].includes(user.role);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [l, s] = await Promise.all([
        api.get('/comm-console/logs'),
        api.get('/comm-console/stats'),
      ]);
      setLogs(l.data);
      setStats(s.data);
    } catch { /* silent */ }
  }

  async function handleSend(e) {
    e.preventDefault();
    setSending(true);
    try {
      const r = await api.post('/comm-console/send', form);
      toast.success(r.data.message);
      setShowCompose(false);
      setForm({ channel: 'email', recipient_group: 'all_students', subject: '', message: '' });
      loadAll();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to send');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Communication Console</h1>
          <p className="text-sm text-gray-500 mt-1">Bulk SMS, Email, WhatsApp & App notifications to any stakeholder group</p>
        </div>
        {canSend && (
          <button onClick={() => setShowCompose(true)} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            <Plus size={16} /> New Communication
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 rounded-xl p-4">
            <p className="text-xs text-gray-500">Total Communications</p>
            <p className="text-2xl font-bold text-blue-600">{stats.total}</p>
          </div>
          <div className="bg-green-50 rounded-xl p-4">
            <p className="text-xs text-gray-500">Today</p>
            <p className="text-2xl font-bold text-green-600">{stats.todayCount}</p>
          </div>
          <div className="bg-purple-50 rounded-xl p-4">
            <p className="text-xs text-gray-500">Total Recipients Reached</p>
            <p className="text-2xl font-bold text-purple-600">{stats.totalReached?.toLocaleString()}</p>
          </div>
          <div className="bg-orange-50 rounded-xl p-4">
            <p className="text-xs text-gray-500">Channels Used</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {stats.byChannel?.map(c => (
                <span key={c.channel} className={`text-xs px-2 py-0.5 rounded-full font-medium ${CH_COLOR[c.channel] || 'bg-gray-100 text-gray-600'}`}>{c.channel}: {c.cnt}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Channel quick-send cards */}
      {canSend && (
        <div className="grid grid-cols-5 gap-3">
          {CHANNELS.map(({ value, label, icon: Icon, color }) => (
            <button key={value} onClick={() => { setForm(f => ({ ...f, channel: value })); setShowCompose(true); }}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 hover:shadow-md transition-all ${color} border-transparent hover:border-current`}>
              <Icon size={24} />
              <span className="text-xs font-semibold">{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Logs */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="px-4 py-3 border-b bg-gray-50">
          <h3 className="text-sm font-semibold text-gray-700">Communication Log</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="text-gray-500 text-xs uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Channel</th>
              <th className="px-4 py-3 text-left">Recipient Group</th>
              <th className="px-4 py-3 text-left">Subject / Message</th>
              <th className="px-4 py-3 text-left">Recipients</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Sent By</th>
              <th className="px-4 py-3 text-left">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-gray-400">No communications sent yet.</td></tr>
            ) : logs.map(l => (
              <tr key={l.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${CH_COLOR[l.channel] || 'bg-gray-100 text-gray-600'}`}>{l.channel.replace('_', ' ')}</span>
                </td>
                <td className="px-4 py-3 text-gray-600 capitalize">{l.recipient_group.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3">
                  {l.subject && <p className="font-medium text-gray-800 truncate max-w-xs">{l.subject}</p>}
                  <p className="text-gray-500 truncate max-w-xs text-xs">{l.message.substring(0, 80)}</p>
                </td>
                <td className="px-4 py-3 text-gray-800 font-medium">{l.recipient_count?.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[l.status] || 'bg-gray-100 text-gray-600'}`}>{l.status}</span>
                </td>
                <td className="px-4 py-3 text-gray-500">{l.sent_by_name || '—'}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleSend} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">New Communication</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Channel *</label>
                <select value={form.channel} onChange={e => setForm(f => ({ ...f, channel: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                  {CHANNELS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Send To *</label>
                <select value={form.recipient_group} onChange={e => setForm(f => ({ ...f, recipient_group: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                  {GROUPS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </div>
            </div>
            {(form.channel === 'email' || form.channel === 'app_notification') && (
              <div>
                <label className="block text-xs text-gray-500 mb-1">Subject</label>
                <input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="Subject line" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            )}
            <div>
              <label className="block text-xs text-gray-500 mb-1">Message *</label>
              <textarea value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} required rows={6} placeholder="Type your message here..." className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
              <p className="text-xs text-gray-400 mt-1">{form.message.length} characters</p>
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={sending} className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2">
                <Send size={14} /> {sending ? 'Sending...' : 'Send Now'}
              </button>
              <button type="button" onClick={() => setShowCompose(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
