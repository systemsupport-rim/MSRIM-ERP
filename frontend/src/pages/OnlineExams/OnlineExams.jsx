import { useState, useEffect, useRef } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { BookOpen, Plus, Edit, Clock, CheckCircle, Award, Database } from 'lucide-react';

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const EXAM_TYPES = ['quiz', 'internal', 'assignment', 'mock', 'practice'];
const STATUS_COLORS = { draft: 'bg-gray-100 text-gray-600', published: 'bg-blue-100 text-blue-700', ongoing: 'bg-green-100 text-green-700', completed: 'bg-purple-100 text-purple-700' };
const DIFF_COLORS = { easy: 'bg-green-100 text-green-700', medium: 'bg-yellow-100 text-yellow-700', hard: 'bg-red-100 text-red-700' };

export default function OnlineExams() {
  const { user } = useAuth();
  const [tab, setTab] = useState('exams');
  const [exams, setExams] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedExam, setSelectedExam] = useState(null);
  const [examDetail, setExamDetail] = useState(null);
  const [results, setResults] = useState([]);
  const [attempt, setAttempt] = useState(null);
  const [responses, setResponses] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [showNewExam, setShowNewExam] = useState(false);
  const [showNewQ, setShowNewQ] = useState(false);
  const [form, setForm] = useState({});
  const [qFilter, setQFilter] = useState({ subject: '', difficulty: '' });
  const [selQIds, setSelQIds] = useState([]);
  const timerRef = useRef(null);

  const isAdmin = ['admin', 'faculty', 'hod'].includes(user.role);
  const isStudent = user.role === 'student';

  useEffect(() => { loadAll(); return () => clearInterval(timerRef.current); }, []);

  async function loadAll() {
    try {
      const [e, q] = await Promise.all([
        api.get('/online-exams/exams'),
        api.get('/online-exams/questions'),
      ]);
      setExams(e.data);
      setQuestions(q.data);
    } catch { /* silent */ }
  }

  async function openExam(exam) {
    setSelectedExam(exam);
    try {
      const r = await api.get(`/online-exams/exams/${exam.id}`);
      setExamDetail(r.data);
      const res = await api.get(`/online-exams/exams/${exam.id}/results`);
      setResults(res.data);
    } catch { /* silent */ }
  }

  async function startExam(exam) {
    try {
      const r = await api.post(`/online-exams/exams/${exam.id}/start`);
      setAttempt(r.data.attempt_id);
      setResponses({});
      const dur = exam.duration_minutes * 60;
      setTimeLeft(dur);
      timerRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) { clearInterval(timerRef.current); handleSubmit(r.data.attempt_id); return 0; }
          return t - 1;
        });
      }, 1000);
      toast.success('Exam started! Good luck!');
    } catch (e) { toast.error(e.response?.data?.error || 'Cannot start exam'); }
  }

  async function handleAnswer(qid, opt) {
    if (!attempt) return;
    setResponses(r => ({ ...r, [qid]: opt }));
    try {
      await api.post(`/online-exams/attempts/${attempt}/answer`, { question_id: qid, selected_option: opt });
    } catch { /* silent */ }
  }

  async function handleSubmit(aid) {
    const id = aid || attempt;
    if (!id) return;
    clearInterval(timerRef.current);
    try {
      const r = await api.post(`/online-exams/attempts/${id}/submit`);
      toast.success(`Submitted! Score: ${r.data.score}/${r.data.totalMarks} — ${r.data.passed ? 'PASSED ✓' : 'FAILED'}`);
      setAttempt(null);
      setTimeLeft(null);
      openExam(selectedExam);
    } catch (e) { toast.error(e.response?.data?.error || 'Failed to submit'); }
  }

  async function handleCreateExam(e) {
    e.preventDefault();
    try {
      await api.post('/online-exams/exams', { ...form, question_ids: selQIds });
      toast.success('Exam created.');
      setShowNewExam(false);
      setForm({});
      setSelQIds([]);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handlePublish(id) {
    try {
      await api.put(`/online-exams/exams/${id}`, { status: 'published' });
      toast.success('Exam published — students can now take it.');
      loadAll();
      openExam(selectedExam);
    } catch { toast.error('Failed'); }
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    try {
      await api.post('/online-exams/questions', form);
      toast.success('Question added to bank.');
      setShowNewQ(false);
      setForm({});
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const filteredQ = questions.filter(q =>
    (!qFilter.subject || q.subject === qFilter.subject) &&
    (!qFilter.difficulty || q.difficulty === qFilter.difficulty)
  );
  const subjects = [...new Set(questions.map(q => q.subject))];
  const fmtTime = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Online Exam Engine</h1>
          <p className="text-sm text-gray-500 mt-1">MCQ-based online assessments with auto-scoring</p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <>
              <button onClick={() => { setForm({}); setShowNewQ(true); }} className="flex items-center gap-2 border border-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50">
                <Database size={16} /> Add Question
              </button>
              <button onClick={() => { setForm({}); setSelQIds([]); setShowNewExam(true); }} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                <Plus size={16} /> New Exam
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        {(['exams', 'question-bank']).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'exams' ? 'Exams' : 'Question Bank'}
          </button>
        ))}
      </div>

      {/* Active exam overlay */}
      {attempt && examDetail && (
        <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
          <div className="max-w-3xl mx-auto p-6">
            <div className="flex items-center justify-between mb-6 sticky top-0 bg-white py-4 border-b">
              <div>
                <h2 className="text-xl font-bold text-gray-800">{examDetail.exam.title}</h2>
                <p className="text-sm text-gray-500">{examDetail.exam.subject}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className={`text-2xl font-mono font-bold ${timeLeft < 300 ? 'text-red-600' : 'text-blue-600'}`}>
                  <Clock size={20} className="inline mr-2" />{fmtTime(timeLeft)}
                </div>
                <button onClick={() => handleSubmit()} className="bg-green-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-green-700">
                  Submit Exam
                </button>
              </div>
            </div>
            {examDetail.questions.map((q, idx) => (
              <div key={q.id} className="bg-white border rounded-xl p-5 mb-4">
                <div className="flex items-start justify-between mb-3">
                  <p className="text-gray-800 font-medium">Q{idx + 1}. {q.question}</p>
                  <span className={`ml-3 text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${DIFF_COLORS[q.difficulty]}`}>{q.difficulty}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {['A', 'B', 'C', 'D'].map(opt => (
                    <button key={opt} onClick={() => handleAnswer(q.id, opt)}
                      className={`flex items-center gap-2 p-3 rounded-lg border-2 text-sm text-left transition-colors ${responses[q.id] === opt ? 'border-blue-500 bg-blue-50 text-blue-700 font-medium' : 'border-gray-200 hover:border-blue-300'}`}>
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${responses[q.id] === opt ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}>{opt}</span>
                      {q[`option_${opt.toLowerCase()}`]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="sticky bottom-4">
              <button onClick={() => handleSubmit()} className="w-full bg-green-600 text-white py-3 rounded-xl font-medium text-lg hover:bg-green-700 shadow-lg">
                Submit Exam ({Object.keys(responses).length}/{examDetail.questions.length} answered)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exams tab */}
      {tab === 'exams' && !attempt && (
        <div className="flex gap-4">
          {/* Exam list */}
          <div className="w-80 space-y-2">
            {exams.length === 0 ? (
              <div className="bg-white rounded-xl border p-6 text-center text-gray-400 text-sm">No exams found.</div>
            ) : exams.map(e => (
              <div key={e.id} onClick={() => openExam(e)}
                className={`bg-white rounded-xl border p-4 cursor-pointer hover:border-blue-300 transition-colors ${selectedExam?.id === e.id ? 'border-blue-500 shadow-sm' : ''}`}>
                <div className="flex items-start justify-between">
                  <p className="font-medium text-gray-800 text-sm">{e.title}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ml-2 ${STATUS_COLORS[e.status]}`}>{e.status}</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">{e.subject} · {e.exam_type}</p>
                <div className="flex gap-3 mt-2 text-xs text-gray-400">
                  <span><Clock size={12} className="inline" /> {e.duration_minutes}m</span>
                  <span><BookOpen size={12} className="inline" /> {e.question_count} Qs</span>
                  <span><Award size={12} className="inline" /> {e.total_marks} marks</span>
                </div>
              </div>
            ))}
          </div>

          {/* Exam detail */}
          <div className="flex-1 bg-white rounded-xl border shadow-sm">
            {!examDetail ? (
              <div className="h-full flex items-center justify-center text-gray-300">
                <div className="text-center"><BookOpen size={48} className="mx-auto mb-3 opacity-30" /><p>Select an exam</p></div>
              </div>
            ) : (
              <div className="p-6 space-y-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">{examDetail.exam.title}</h2>
                    <p className="text-sm text-gray-500 mt-1">{examDetail.exam.subject} · {examDetail.exam.exam_type}</p>
                    <div className="flex gap-4 mt-2 text-sm text-gray-500">
                      <span>{examDetail.exam.duration_minutes} minutes</span>
                      <span>{examDetail.exam.total_marks} marks</span>
                      <span>Pass: {examDetail.exam.pass_marks} marks</span>
                      <span>{examDetail.questions.length} questions</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {isAdmin && examDetail.exam.status === 'draft' && (
                      <button onClick={() => handlePublish(examDetail.exam.id)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Publish</button>
                    )}
                    {isStudent && examDetail.exam.status === 'published' && (
                      <button onClick={() => startExam(examDetail.exam)} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 flex items-center gap-2">
                        <CheckCircle size={16} /> Start Exam
                      </button>
                    )}
                  </div>
                </div>

                {examDetail.exam.instructions && (
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-sm font-medium text-blue-700 mb-1">Instructions</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{examDetail.exam.instructions}</p>
                  </div>
                )}

                {/* Results */}
                {results.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Results ({results.length} attempts)</h3>
                    <div className="overflow-hidden rounded-xl border">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                          <tr>
                            <th className="px-4 py-2 text-left">Student</th>
                            <th className="px-4 py-2 text-left">Score</th>
                            <th className="px-4 py-2 text-left">Status</th>
                            <th className="px-4 py-2 text-left">Submitted</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {results.map(r => (
                            <tr key={r.id} className="hover:bg-gray-50">
                              <td className="px-4 py-2 font-medium">{r.student_name}</td>
                              <td className="px-4 py-2">
                                <span className={`font-bold ${r.score >= (examDetail.exam.pass_marks || 0) ? 'text-green-600' : 'text-red-600'}`}>{r.score ?? '—'}</span>
                                <span className="text-gray-400">/{examDetail.exam.total_marks}</span>
                              </td>
                              <td className="px-4 py-2">
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[r.status]}`}>{r.status}</span>
                              </td>
                              <td className="px-4 py-2 text-gray-400 text-xs">{r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Question bank tab */}
      {tab === 'question-bank' && (
        <div>
          <div className="flex gap-3 mb-4">
            <select value={qFilter.subject} onChange={e => setQFilter(f => ({ ...f, subject: e.target.value }))} className="border rounded-lg px-3 py-2 text-sm">
              <option value="">All Subjects</option>
              {subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={qFilter.difficulty} onChange={e => setQFilter(f => ({ ...f, difficulty: e.target.value }))} className="border rounded-lg px-3 py-2 text-sm">
              <option value="">All Difficulties</option>
              {DIFFICULTIES.map(d => <option key={d} value={d} className="capitalize">{d}</option>)}
            </select>
            <span className="text-sm text-gray-500 self-center">{filteredQ.length} questions</span>
          </div>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Question</th>
                  <th className="px-4 py-3 text-left">Subject</th>
                  <th className="px-4 py-3 text-left">Difficulty</th>
                  <th className="px-4 py-3 text-left">Marks</th>
                  <th className="px-4 py-3 text-left">Answer</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredQ.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-gray-400">No questions in bank.</td></tr>
                ) : filteredQ.map(q => (
                  <tr key={q.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium text-gray-800 truncate">{q.question}</p>
                      {q.topic && <p className="text-xs text-gray-400">{q.topic}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{q.subject}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${DIFF_COLORS[q.difficulty]}`}>{q.difficulty}</span></td>
                    <td className="px-4 py-3 font-medium">{q.marks}</td>
                    {isAdmin && <td className="px-4 py-3"><span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-bold">{q.correct_option}</span></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Question Modal */}
      {showNewQ && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleAddQuestion} className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-800">Add Question to Bank</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Subject *</label>
                <input value={form.subject || ''} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Topic</label>
                <input value={form.topic || ''} onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Question *</label>
              <textarea value={form.question || ''} onChange={e => setForm(f => ({ ...f, question: e.target.value }))} required rows={3} className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
            </div>
            {['A', 'B', 'C', 'D'].map(opt => (
              <div key={opt}>
                <label className="block text-xs text-gray-500 mb-1">Option {opt} *</label>
                <input value={form[`option_${opt.toLowerCase()}`] || ''} onChange={e => setForm(f => ({ ...f, [`option_${opt.toLowerCase()}`]: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            ))}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Correct Option *</label>
                <select value={form.correct_option || ''} onChange={e => setForm(f => ({ ...f, correct_option: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="">Select</option>
                  {['A', 'B', 'C', 'D'].map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Difficulty</label>
                <select value={form.difficulty || 'medium'} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                  {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Marks</label>
                <input type="number" step="0.5" min="0" value={form.marks || 1} onChange={e => setForm(f => ({ ...f, marks: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Add Question</button>
              <button type="button" onClick={() => setShowNewQ(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* New Exam Modal */}
      {showNewExam && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleCreateExam} className="bg-white rounded-2xl p-6 w-full max-w-2xl shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-800">Create New Exam</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-gray-500 mb-1">Title *</label>
                <input value={form.title || ''} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Subject</label>
                <input value={form.subject || ''} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Type</label>
                <select value={form.exam_type || 'quiz'} onChange={e => setForm(f => ({ ...f, exam_type: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm">
                  {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Duration (minutes)</label>
                <input type="number" min="5" value={form.duration_minutes || 60} onChange={e => setForm(f => ({ ...f, duration_minutes: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Pass Marks</label>
                <input type="number" min="0" value={form.pass_marks || ''} onChange={e => setForm(f => ({ ...f, pass_marks: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Start Date/Time</label>
                <input type="datetime-local" value={form.scheduled_start || ''} onChange={e => setForm(f => ({ ...f, scheduled_start: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">End Date/Time</label>
                <input type="datetime-local" value={form.scheduled_end || ''} onChange={e => setForm(f => ({ ...f, scheduled_end: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Instructions</label>
              <textarea value={form.instructions || ''} onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-2">Select Questions ({selQIds.length} selected)</label>
              <div className="border rounded-xl max-h-48 overflow-y-auto divide-y">
                {questions.map(q => (
                  <label key={q.id} className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-blue-50 ${selQIds.includes(q.id) ? 'bg-blue-50' : ''}`}>
                    <input type="checkbox" checked={selQIds.includes(q.id)} onChange={e => setSelQIds(ids => e.target.checked ? [...ids, q.id] : ids.filter(i => i !== q.id))} className="rounded" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 truncate">{q.question}</p>
                      <p className="text-xs text-gray-400">{q.subject} · {q.difficulty} · {q.marks}m</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700">Create Exam</button>
              <button type="button" onClick={() => setShowNewExam(false)} className="flex-1 border py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
