import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { FileText, Users, TrendingUp, Award, Search } from 'lucide-react';

const CURRENT_AY = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

export default function ReportCards() {
  const { user } = useAuth();
  const [tab, setTab] = useState('individual');
  const [card, setCard] = useState(null);
  const [classReport, setClassReport] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [ay, setAy] = useState(CURRENT_AY);
  const [sem, setSem] = useState('');
  const [dept, setDept] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = ['admin', 'registrar', 'hod', 'faculty'].includes(user.role);
  const isStudent = user.role === 'student';
  const isParent = user.role === 'parent';

  useEffect(() => {
    if (isStudent || isParent) loadMyCard();
    if (isAdmin) loadStudents();
  }, []);

  async function loadMyCard() {
    setLoading(true);
    try {
      const r = await api.get(`/report-cards/student/me?academic_year=${ay}${sem ? `&semester=${sem}` : ''}`);
      setCard(r.data);
    } catch { toast.error('Failed to load report card'); }
    finally { setLoading(false); }
  }

  async function loadStudents() {
    try {
      const r = await api.get('/students?limit=500');
      setStudents(Array.isArray(r.data) ? r.data : (r.data.students || []));
    } catch { /* silent */ }
  }

  async function loadStudentCard(sid) {
    setLoading(true);
    try {
      const r = await api.get(`/report-cards/student/${sid}?academic_year=${ay}${sem ? `&semester=${sem}` : ''}`);
      setCard(r.data);
      setSelectedStudent(sid);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }

  async function loadClassReport() {
    setLoading(true);
    try {
      const r = await api.get(`/report-cards/class-report?academic_year=${ay}${dept ? `&department=${dept}` : ''}`);
      setClassReport(r.data);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }

  const depts = [...new Set(students.map(s => s.department).filter(Boolean))];
  const attnColor = p => p == null ? 'text-gray-400' : p >= 85 ? 'text-green-600' : p >= 75 ? 'text-yellow-600' : 'text-red-600';

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Report Cards</h1>
          <p className="text-sm text-gray-500 mt-1">Student academic performance report with attendance, marks & scores</p>
        </div>
        <div className="flex gap-2">
          <input value={ay} onChange={e => setAy(e.target.value)} placeholder="2026-2027" className="border rounded-lg px-3 py-1.5 text-sm w-32" />
          <select value={sem} onChange={e => setSem(e.target.value)} className="border rounded-lg px-3 py-1.5 text-sm">
            <option value="">All Sems</option>
            {[1, 2, 3, 4].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
        </div>
      </div>

      {isAdmin && (
        <div className="flex gap-2 border-b">
          {['individual', 'class'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {t === 'individual' ? 'Individual Report Card' : 'Class Report'}
            </button>
          ))}
        </div>
      )}

      {/* Class report tab */}
      {tab === 'class' && isAdmin && (
        <div className="space-y-4">
          <div className="flex gap-3">
            <select value={dept} onChange={e => setDept(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
              <option value="">All Departments</option>
              {depts.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <button onClick={loadClassReport} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Generate Report</button>
          </div>
          {classReport.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Student</th>
                    <th className="px-4 py-3 text-left">USN</th>
                    <th className="px-4 py-3 text-left">Dept</th>
                    <th className="px-4 py-3 text-left">Batch</th>
                    <th className="px-4 py-3 text-left">Attendance</th>
                    <th className="px-4 py-3 text-left">Classes</th>
                    <th className="px-4 py-3 text-left">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {classReport.map(r => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{r.name}</td>
                      <td className="px-4 py-3 text-gray-600">{r.usn || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{r.department || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{r.batch_year || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`font-bold ${attnColor(r.attendance_pct)}`}>{r.attendance_pct != null ? `${r.attendance_pct}%` : '—'}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{r.total_classes > 0 ? `${r.present_count}/${r.total_classes}` : '—'}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => { loadStudentCard(r.id); setTab('individual'); }} className="text-blue-600 text-xs hover:underline">View Full</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Individual report */}
      {tab === 'individual' && (
        <div className="space-y-4">
          {isAdmin && (
            <div className="flex gap-3">
              <select value={selectedStudent || ''} onChange={e => e.target.value && loadStudentCard(e.target.value)} className="border rounded-lg px-3 py-2 text-sm flex-1 max-w-md">
                <option value="">Select a student…</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.name} ({s.usn || s.email})</option>)}
              </select>
              {(isStudent || isParent) && (
                <button onClick={loadMyCard} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Load My Report Card</button>
              )}
            </div>
          )}
          {(isStudent || isParent) && !card && (
            <button onClick={loadMyCard} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Load My Report Card</button>
          )}

          {loading && <div className="text-center py-12 text-gray-400">Loading report card…</div>}

          {!loading && card && (
            <div className="space-y-6">
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">{card.student.name}</h2>
                    <p className="text-blue-200 mt-1">{card.student.usn || card.student.email} · {card.student.department || 'MBA'}</p>
                    <p className="text-blue-200 text-sm">Batch: {card.student.batch_year || '—'}</p>
                  </div>
                  <div className="text-right">
                    {card.cgpa && (
                      <div className="bg-white/20 rounded-xl px-4 py-2">
                        <p className="text-xs text-blue-200">CGPA</p>
                        <p className="text-3xl font-bold">{card.cgpa}</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-6 mt-4 pt-4 border-t border-blue-500/40">
                  <div>
                    <p className="text-xs text-blue-200">Academic Year</p>
                    <p className="font-semibold">{card.academic_year || ay}</p>
                  </div>
                  {card.semester && <div><p className="text-xs text-blue-200">Semester</p><p className="font-semibold">{card.semester}</p></div>}
                  {card.attendancePct != null && (
                    <div>
                      <p className="text-xs text-blue-200">Overall Attendance</p>
                      <p className={`text-xl font-bold ${card.attendancePct >= 75 ? 'text-green-300' : 'text-red-300'}`}>{card.attendancePct}%</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Attendance by course */}
              {card.attendance.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border p-5">
                  <h3 className="font-semibold text-gray-800 mb-4">Attendance by Course</h3>
                  <div className="space-y-3">
                    {card.attendance.map((a, i) => {
                      const pct = a.total_classes > 0 ? Math.round((a.present_count / a.total_classes) * 100) : 0;
                      return (
                        <div key={i} className="flex items-center gap-4">
                          <span className="text-sm text-gray-600 w-32 truncate">Course #{a.course_id}</span>
                          <div className="flex-1 bg-gray-200 rounded-full h-2">
                            <div className={`h-2 rounded-full ${pct >= 75 ? 'bg-green-500' : pct >= 65 ? 'bg-yellow-400' : 'bg-red-500'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className={`text-sm font-bold w-12 text-right ${attnColor(pct)}`}>{pct}%</span>
                          <span className="text-xs text-gray-400 w-20 text-right">{a.present_count}/{a.total_classes}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Exam marks */}
              {card.marks.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border p-5">
                  <h3 className="font-semibold text-gray-800 mb-4">Exam Results</h3>
                  <table className="w-full text-sm">
                    <thead className="text-gray-500 text-xs uppercase border-b">
                      <tr>
                        <th className="pb-2 text-left">Course</th>
                        <th className="pb-2 text-left">Exam</th>
                        <th className="pb-2 text-left">Marks</th>
                        <th className="pb-2 text-left">Grade</th>
                        <th className="pb-2 text-left">GPA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {card.marks.map((m, i) => (
                        <tr key={i}>
                          <td className="py-2 font-medium">{m.course_name || `Course #${m.course_id}`}</td>
                          <td className="py-2 text-gray-600">{m.exam_type || '—'}</td>
                          <td className="py-2 font-bold">{m.marks_obtained ?? '—'}{m.total_marks ? `/${m.total_marks}` : ''}</td>
                          <td className="py-2"><span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-bold">{m.grade || '—'}</span></td>
                          <td className="py-2 font-bold">{m.gpa ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Online exam scores */}
              {card.onlineScores.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border p-5">
                  <h3 className="font-semibold text-gray-800 mb-4">Online Exam Scores</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {card.onlineScores.map((s, i) => (
                      <div key={i} className="border rounded-xl p-3">
                        <p className="font-medium text-sm text-gray-800 truncate">{s.title}</p>
                        <p className="text-xs text-gray-500">{s.subject}</p>
                        <p className="text-xl font-bold text-blue-600 mt-1">{s.score}<span className="text-sm text-gray-400">/{s.total_marks}</span></p>
                        <p className={`text-xs font-medium mt-1 ${s.score >= (s.total_marks * 0.4) ? 'text-green-600' : 'text-red-600'}`}>
                          {Math.round((s.score / s.total_marks) * 100)}%
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {card.attendance.length === 0 && card.marks.length === 0 && card.onlineScores.length === 0 && (
                <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-400">
                  <TrendingUp size={40} className="mx-auto mb-3 opacity-30" />
                  <p>No academic records found for this period.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
