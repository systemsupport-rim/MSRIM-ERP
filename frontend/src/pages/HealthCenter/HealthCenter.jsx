import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Heart, Plus, Package, User, AlertTriangle, ChevronRight } from 'lucide-react';

const TABS = ['visits', 'records', 'stock'];
const VISIT_STATUS = ['waiting', 'consulting', 'completed', 'referred'];
const STATUS_COLORS = {
  waiting: 'bg-yellow-100 text-yellow-700',
  consulting: 'bg-blue-100 text-blue-700',
  completed: 'bg-green-100 text-green-700',
  referred: 'bg-purple-100 text-purple-700',
};

export default function HealthCenter() {
  const { user } = useAuth();
  const [tab, setTab] = useState('visits');
  const [visits, setVisits] = useState([]);
  const [records, setRecords] = useState([]);
  const [stock, setStock] = useState([]);
  const [stats, setStats] = useState(null);
  const [showAddVisit, setShowAddVisit] = useState(false);
  const [showAddStock, setShowAddStock] = useState(false);
  const [showEditRecord, setShowEditRecord] = useState(false);
  const [myRecord, setMyRecord] = useState(null);
  const [form, setForm] = useState({});

  const isAdmin = ['admin', 'registrar'].includes(user.role);
  const isStaff = ['admin', 'registrar', 'hod', 'faculty'].includes(user.role);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [v, s, st] = await Promise.all([
        api.get('/health-center/visits'),
        api.get('/health-center/stats'),
        isAdmin ? api.get('/health-center/stock') : Promise.resolve({ data: [] }),
      ]);
      setVisits(v.data);
      setStats(st.data);
      setStock(s.data);
      if (isStaff) {
        const r = await api.get('/health-center/records');
        setRecords(Array.isArray(r.data) ? r.data : []);
      } else {
        const r = await api.get('/health-center/records');
        setMyRecord(r.data);
      }
    } catch { /* silent */ }
  }

  async function handleAddVisit(e) {
    e.preventDefault();
    try {
      await api.post('/health-center/visits', form);
      toast.success('Visit recorded.');
      setShowAddVisit(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleSaveRecord(e) {
    e.preventDefault();
    try {
      await api.post('/health-center/records', form);
      toast.success('Health record saved.');
      setShowEditRecord(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleAddStock(e) {
    e.preventDefault();
    try {
      await api.post('/health-center/stock', form);
      toast.success('Medicine added.');
      setShowAddStock(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Health & Medical Center</h1>
          <p className="text-sm text-gray-500 mt-1">Student clinic, health records & medical stock</p>
        </div>
        {isAdmin && (
          <button onClick={() => { setForm({}); setShowAddVisit(true); }} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            <Plus size={16} /> Log Visit
          </button>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Today's Visits", value: stats.todayVisits, icon: Heart, color: 'text-red-500' },
            { label: 'Total Patients', value: stats.totalPatients, icon: User, color: 'text-blue-500' },
            { label: 'Health Records', value: stats.records, icon: ChevronRight, color: 'text-green-500' },
            { label: 'Low Stock Items', value: stats.lowStock, icon: AlertTriangle, color: 'text-orange-500' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white rounded-xl p-4 shadow-sm border">
              <div className="flex items-center gap-3">
                <Icon size={20} className={color} />
                <div>
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-2xl font-bold text-gray-800">{value}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b">
        {TABS.filter(t => t !== 'stock' || isAdmin).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'visits' ? 'Visit Log' : t === 'records' ? 'Health Records' : 'Medical Stock'}
          </button>
        ))}
      </div>

      {tab === 'visits' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Patient</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Symptoms</th>
                <th className="px-4 py-3 text-left">Diagnosis</th>
                <th className="px-4 py-3 text-left">Doctor</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visits.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-gray-400">No visits recorded.</td></tr>
              ) : visits.map(v => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{v.patient_name || `Patient #${v.patient_id}`}</td>
                  <td className="px-4 py-3 text-gray-500">{v.visit_date}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{v.symptoms || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{v.diagnosis || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{v.doctor_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[v.status] || 'bg-gray-100 text-gray-600'}`}>{v.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'records' && isStaff && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Student</th>
                <th className="px-4 py-3 text-left">Blood Group</th>
                <th className="px-4 py-3 text-left">Allergies</th>
                <th className="px-4 py-3 text-left">Emergency Contact</th>
                <th className="px-4 py-3 text-left">Emergency Phone</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-gray-400">No health records found.</td></tr>
              ) : records.map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{r.student_name}</td>
                  <td className="px-4 py-3"><span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-bold">{r.blood_group || '—'}</span></td>
                  <td className="px-4 py-3 text-gray-600">{r.allergies || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.emergency_contact || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.emergency_phone || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'records' && !isStaff && (
        <div className="bg-white rounded-xl shadow-sm border p-6 max-w-lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">My Health Record</h3>
            <button onClick={() => { setForm(myRecord || {}); setShowEditRecord(true); }} className="text-blue-600 text-sm hover:underline">
              {myRecord ? 'Edit' : 'Add Record'}
            </button>
          </div>
          {myRecord ? (
            <div className="space-y-3 text-sm">
              {[['Blood Group', myRecord.blood_group], ['Allergies', myRecord.allergies], ['Chronic Conditions', myRecord.chronic_conditions], ['Emergency Contact', myRecord.emergency_contact], ['Emergency Phone', myRecord.emergency_phone], ['Insurance #', myRecord.insurance_number]].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b pb-2">
                  <span className="text-gray-500">{k}</span>
                  <span className="font-medium">{v || '—'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm">No health record on file. Click "Add Record" to create one.</p>
          )}
        </div>
      )}

      {tab === 'stock' && isAdmin && (
        <div>
          <div className="flex justify-end mb-3">
            <button onClick={() => { setForm({}); setShowAddStock(true); }} className="flex items-center gap-2 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700">
              <Plus size={14} /> Add Medicine
            </button>
          </div>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Medicine</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Quantity</th>
                  <th className="px-4 py-3 text-left">Unit</th>
                  <th className="px-4 py-3 text-left">Expiry</th>
                  <th className="px-4 py-3 text-left">Reorder At</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {stock.map(s => (
                  <tr key={s.id} className={`hover:bg-gray-50 ${s.quantity <= s.reorder_level ? 'bg-red-50' : ''}`}>
                    <td className="px-4 py-3 font-medium">{s.medicine_name}</td>
                    <td className="px-4 py-3 text-gray-600 capitalize">{s.category}</td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${s.quantity <= s.reorder_level ? 'text-red-600' : 'text-green-600'}`}>{s.quantity}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{s.unit}</td>
                    <td className="px-4 py-3 text-gray-600">{s.expiry_date || '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{s.reorder_level}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Visit Modal */}
      {showAddVisit && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAddVisit} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Log Medical Visit</h2>
            <div className="grid grid-cols-2 gap-3">
              {[['symptoms', 'Symptoms'], ['diagnosis', 'Diagnosis'], ['prescription', 'Prescription'], ['doctor_name', 'Doctor Name'], ['referred_to', 'Referred To'], ['follow_up_date', 'Follow-up Date']].map(([k, l]) => (
                <div key={k} className={k === 'symptoms' || k === 'diagnosis' || k === 'prescription' ? 'col-span-2' : ''}>
                  <label className="block text-xs text-gray-500 mb-1">{l}</label>
                  <input type={k === 'follow_up_date' ? 'date' : 'text'} value={form[k] || ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
              ))}
              <div>
                <label className="block text-xs text-gray-500 mb-1">Status</label>
                <select value={form.status || 'completed'} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                  {VISIT_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Save Visit</button>
              <button type="button" onClick={() => setShowAddVisit(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Health Record Modal */}
      {showEditRecord && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleSaveRecord} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">My Health Record</h2>
            {[['blood_group', 'Blood Group', 'text'], ['allergies', 'Allergies', 'text'], ['chronic_conditions', 'Chronic Conditions', 'text'], ['emergency_contact', 'Emergency Contact Name', 'text'], ['emergency_phone', 'Emergency Phone', 'tel'], ['insurance_number', 'Insurance Number', 'text']].map(([k, l, t]) => (
              <div key={k}>
                <label className="block text-xs text-gray-500 mb-1">{l}</label>
                <input type={t} value={form[k] || ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            ))}
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Save</button>
              <button type="button" onClick={() => setShowEditRecord(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Stock Modal */}
      {showAddStock && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAddStock} className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800">Add Medicine to Stock</h2>
            {[['medicine_name', 'Medicine Name *', 'text'], ['category', 'Category', 'text'], ['unit', 'Unit (tablets/bottles/sachets)', 'text'], ['expiry_date', 'Expiry Date', 'date']].map(([k, l, t]) => (
              <div key={k}>
                <label className="block text-xs text-gray-500 mb-1">{l}</label>
                <input type={t} value={form[k] || ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} required={k === 'medicine_name'} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Quantity</label>
                <input type="number" min="0" value={form.quantity || ''} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Reorder Level</label>
                <input type="number" min="0" value={form.reorder_level || ''} onChange={e => setForm(f => ({ ...f, reorder_level: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700">Add</button>
              <button type="button" onClick={() => setShowAddStock(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
