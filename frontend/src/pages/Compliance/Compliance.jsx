import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { FileSearch, Download, CheckCircle, RefreshCw, Trash2, Eye, X, ChevronRight } from 'lucide-react';

const REPORT_TYPES = [
  { type: 'aishe',    label: 'AISHE',    desc: 'All India Survey on Higher Education (MHRD)',   color: 'bg-blue-50 border-blue-200',   badge: 'bg-blue-100 text-blue-700' },
  { type: 'aicte',   label: 'AICTE',    desc: 'AICTE Annual Report & Compliance',              color: 'bg-purple-50 border-purple-200', badge: 'bg-purple-100 text-purple-700' },
  { type: 'ugc',     label: 'UGC',      desc: 'UGC Data Returns',                              color: 'bg-indigo-50 border-indigo-200', badge: 'bg-indigo-100 text-indigo-700' },
  { type: 'naac_ssr',label: 'NAAC SSR', desc: 'NAAC Self-Study Report Data',                  color: 'bg-green-50 border-green-200',   badge: 'bg-green-100 text-green-700' },
  { type: 'nirf',    label: 'NIRF',     desc: 'National Institutional Ranking Framework',      color: 'bg-orange-50 border-orange-200', badge: 'bg-orange-100 text-orange-700' },
  { type: 'nba',     label: 'NBA',      desc: 'National Board of Accreditation',               color: 'bg-red-50 border-red-200',       badge: 'bg-red-100 text-red-700' },
];

const STATUS_COLORS = {
  draft:     'px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600',
  generated: 'px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700',
  submitted: 'px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700',
};

export default function Compliance() {
  const { user } = useAuth();
  const canSubmit = ['admin', 'registrar'].includes(user.role);

  const [tab, setTab]           = useState('generate');
  const [reports, setReports]   = useState([]);
  const [stats, setStats]       = useState(null);
  const [academicYear, setAcademicYear] = useState('2024-25');
  const [generating, setGenerating]   = useState({});
  const [viewData, setViewData] = useState(null);  // { report, data }
  const [loading, setLoading]   = useState(false);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [rpts, st] = await Promise.all([api.get('/compliance'), api.get('/compliance/stats')]);
      setReports(rpts.data);
      setStats(st.data);
    } catch { toast.error('Failed to load compliance data.'); }
    setLoading(false);
  }

  async function handleGenerate(report_type) {
    setGenerating(g => ({ ...g, [report_type]: true }));
    try {
      const r = await api.post('/compliance/generate', { report_type, academic_year: academicYear });
      toast.success(`${report_type.toUpperCase()} report generated!`);
      loadAll();
      // Show data immediately
      setViewData({ type: report_type, data: r.data.data, id: r.data.id, academic_year: academicYear });
      setTab('history');
    } catch (e) { toast.error(e.response?.data?.error || 'Generation failed.'); }
    setGenerating(g => ({ ...g, [report_type]: false }));
  }

  async function handleSubmit(id) {
    try {
      await api.put(`/compliance/${id}/submit`);
      toast.success('Report marked as submitted.');
      loadAll();
    } catch { toast.error('Failed.'); }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this report?')) return;
    try {
      await api.delete(`/compliance/${id}`);
      toast.success('Report deleted.');
      loadAll();
    } catch { toast.error('Delete failed.'); }
  }

  async function handleViewData(id) {
    try {
      const r = await api.get(`/compliance/${id}/data`);
      setViewData({ type: r.data.report_type, data: r.data.generated_data, id, academic_year: r.data.academic_year });
    } catch { toast.error('Failed to load data.'); }
  }

  // Get latest report per type for the current academic year
  function getLatestForType(type) {
    return reports.filter(r => r.report_type === type && r.academic_year === academicYear)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  }

  const CURRENT_YEAR = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => {
    const y = CURRENT_YEAR - i;
    return `${y}-${String(y + 1).slice(-2)}`;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <FileSearch className="w-6 h-6 text-blue-600" /> Compliance Reports
        </h1>
        <select className="input" value={academicYear} onChange={e => setAcademicYear(e.target.value)}>
          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        {[{ id: 'generate', label: 'Generate Reports' }, { id: 'history', label: 'Report History' }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 text-sm font-medium transition-colors ${tab === t.id ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: Generate Reports */}
      {tab === 'generate' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REPORT_TYPES.map(rt => {
            const latest = getLatestForType(rt.type);
            const isGen  = generating[rt.type];
            return (
              <div key={rt.type} className={`card border ${rt.color} flex flex-col gap-3`}>
                <div className="flex items-start justify-between">
                  <div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${rt.badge}`}>{rt.label}</span>
                    <p className="text-sm text-gray-600 mt-2 leading-snug">{rt.desc}</p>
                  </div>
                </div>
                {latest && (
                  <div className="text-xs text-gray-500 border-t pt-2">
                    <span>Last: {new Date(latest.created_at).toLocaleDateString()}</span>
                    <span className="ml-2"><span className={STATUS_COLORS[latest.status]}>{latest.status}</span></span>
                  </div>
                )}
                <div className="flex gap-2 mt-auto">
                  <button
                    className="btn-primary flex-1 flex items-center justify-center gap-1 text-sm"
                    onClick={() => handleGenerate(rt.type)}
                    disabled={isGen}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isGen ? 'animate-spin' : ''}`} />
                    {isGen ? 'Generating…' : 'Generate'}
                  </button>
                  {latest && latest.status === 'generated' && canSubmit && (
                    <button className="btn-secondary flex items-center gap-1 text-sm" onClick={() => handleSubmit(latest.id)}>
                      <CheckCircle className="w-3.5 h-3.5" /> Submit
                    </button>
                  )}
                  {latest && (
                    <button className="btn-secondary flex items-center gap-1 text-sm" onClick={() => handleViewData(latest.id)}>
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: Report History */}
      {tab === 'history' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Type</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Academic Year</th>
                <th className="text-center py-3 px-4 font-semibold text-gray-600">Status</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Generated By</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-600">Generated On</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="text-center py-10 text-gray-400"><RefreshCw className="w-5 h-5 animate-spin mx-auto" /></td></tr>}
              {!loading && reports.length === 0 && (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">No reports generated yet.</td></tr>
              )}
              {reports.map(r => {
                const rt = REPORT_TYPES.find(x => x.type === r.report_type);
                return (
                  <tr key={r.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${rt?.badge || 'bg-gray-100 text-gray-700'}`}>
                        {rt?.label || r.report_type.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium">{r.academic_year}</td>
                    <td className="py-3 px-4 text-center"><span className={STATUS_COLORS[r.status]}>{r.status}</span></td>
                    <td className="py-3 px-4 text-gray-600">{r.generated_by_name || '—'}</td>
                    <td className="py-3 px-4 text-gray-500">{new Date(r.created_at).toLocaleString()}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button className="text-blue-600 hover:underline text-xs flex items-center gap-1" onClick={() => handleViewData(r.id)}>
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        {r.status === 'generated' && canSubmit && (
                          <button className="text-green-600 hover:underline text-xs flex items-center gap-1" onClick={() => handleSubmit(r.id)}>
                            <CheckCircle className="w-3.5 h-3.5" /> Submit
                          </button>
                        )}
                        {user.role === 'admin' && (
                          <button className="text-red-500 hover:underline text-xs" onClick={() => handleDelete(r.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* View Data Modal */}
      {viewData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="text-lg font-semibold">{viewData.type?.toUpperCase()} Report Data</h2>
                <p className="text-sm text-gray-500">Academic Year: {viewData.academic_year}</p>
              </div>
              <button onClick={() => setViewData(null)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="overflow-y-auto p-5 space-y-3 flex-1">
              {viewData.data && Object.entries(viewData.data).map(([key, value]) => (
                <div key={key} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-semibold text-gray-600 capitalize w-40 flex-shrink-0">
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span className="text-sm text-gray-800 break-all">
                    {Array.isArray(value)
                      ? (
                        <div className="space-y-1">
                          {value.slice(0, 10).map((item, i) => (
                            <div key={i} className="text-xs bg-white rounded px-2 py-1 border">
                              {typeof item === 'object' ? Object.entries(item).map(([k, v]) => `${k}: ${v}`).join(' | ') : String(item)}
                            </div>
                          ))}
                          {value.length > 10 && <div className="text-xs text-gray-400">…and {value.length - 10} more</div>}
                        </div>
                      )
                      : typeof value === 'object' && value !== null
                        ? JSON.stringify(value)
                        : String(value ?? '—')
                    }
                  </span>
                </div>
              ))}
            </div>
            <div className="p-4 border-t flex justify-end">
              <button className="btn-secondary" onClick={() => setViewData(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
