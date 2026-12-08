import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { User, Github, Linkedin, Globe, Plus, X, ExternalLink, Trash2, Edit2 } from 'lucide-react';

const ACH_TYPE_COLORS = {
  award: 'bg-yellow-100 text-yellow-700',
  certification: 'bg-blue-100 text-blue-700',
  publication: 'bg-purple-100 text-purple-700',
  competition: 'bg-red-100 text-red-700',
  internship: 'bg-green-100 text-green-700',
  other: 'bg-gray-100 text-gray-700',
};
const PROJECT_STATUS_COLORS = {
  completed: 'bg-green-100 text-green-700',
  ongoing: 'bg-blue-100 text-blue-700',
};
const ACH_TYPES = ['award', 'certification', 'publication', 'competition', 'internship', 'other'];

export default function Portfolio() {
  const { user } = useAuth();

  const [tab, setTab] = useState('projects');
  const [portfolio, setPortfolio] = useState(null);
  const [projects, setProjects] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showAddProject, setShowAddProject] = useState(false);
  const [showAddAch, setShowAddAch] = useState(false);
  const [profileForm, setProfileForm] = useState({ bio: '', skills: '', linkedin_url: '', github_url: '', website_url: '' });
  const [projForm, setProjForm] = useState({ title: '', description: '', tech_stack: '', project_url: '', status: 'completed' });
  const [achForm, setAchForm] = useState({ type: 'award', title: '', description: '', date: '' });

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    try {
      const [p, pr, ac] = await Promise.all([
        api.get('/portfolio/my'),
        api.get('/portfolio/my/projects'),
        api.get('/portfolio/my/achievements'),
      ]);
      setPortfolio(p.data);
      setProjects(pr.data);
      setAchievements(ac.data);
      setProfileForm({
        bio: p.data.bio || '',
        skills: p.data.skills || '',
        linkedin_url: p.data.linkedin_url || '',
        github_url: p.data.github_url || '',
        website_url: p.data.website_url || '',
      });
    } catch { /* silent */ }
  }

  async function handleSaveProfile() {
    try {
      await api.put('/portfolio/my', profileForm);
      toast.success('Profile updated.');
      setShowEditProfile(false);
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleAddProject() {
    if (!projForm.title) return toast.error('Title is required.');
    try {
      await api.post('/portfolio/my/projects', projForm);
      toast.success('Project added.');
      setShowAddProject(false);
      setProjForm({ title: '', description: '', tech_stack: '', project_url: '', status: 'completed' });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDeleteProject(id) {
    if (!confirm('Delete this project?')) return;
    try {
      await api.delete(`/portfolio/my/projects/${id}`);
      toast.success('Project deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleAddAch() {
    if (!achForm.type || !achForm.title) return toast.error('Type and title are required.');
    try {
      await api.post('/portfolio/my/achievements', achForm);
      toast.success('Achievement added.');
      setShowAddAch(false);
      setAchForm({ type: 'award', title: '', description: '', date: '' });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  async function handleDeleteAch(id) {
    if (!confirm('Delete this achievement?')) return;
    try {
      await api.delete(`/portfolio/my/achievements/${id}`);
      toast.success('Achievement deleted.');
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
  }

  const skillList = portfolio?.skills ? portfolio.skills.split(',').map(s => s.trim()).filter(Boolean) : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My e-Portfolio</h1>

      {/* Profile Card */}
      <div className="card">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-msrim-blue/10 flex items-center justify-center shrink-0">
              <User size={32} className="text-msrim-blue" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
              <p className="text-sm text-gray-500">{user.email}</p>
              {portfolio?.bio && <p className="text-sm text-gray-700 max-w-xl">{portfolio.bio}</p>}
              {skillList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {skillList.map(s => (
                    <span key={s} className="px-2 py-0.5 rounded-full text-xs font-medium bg-msrim-blue/10 text-msrim-blue">{s}</span>
                  ))}
                </div>
              )}
              <div className="flex gap-3 mt-2">
                {portfolio?.linkedin_url && <a href={portfolio.linkedin_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm"><Linkedin size={15} />LinkedIn</a>}
                {portfolio?.github_url && <a href={portfolio.github_url} target="_blank" rel="noreferrer" className="text-gray-700 hover:text-gray-900 flex items-center gap-1 text-sm"><Github size={15} />GitHub</a>}
                {portfolio?.website_url && <a href={portfolio.website_url} target="_blank" rel="noreferrer" className="text-green-600 hover:text-green-800 flex items-center gap-1 text-sm"><Globe size={15} />Website</a>}
              </div>
            </div>
          </div>
          <button className="btn-primary flex items-center gap-1 shrink-0" onClick={() => setShowEditProfile(true)}>
            <Edit2 size={15} /> Edit Profile
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {[{ id: 'projects', label: `Projects (${projects.length})` }, { id: 'achievements', label: `Achievements (${achievements.length})` }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${tab === t.id ? 'bg-white text-msrim-blue shadow-sm' : 'text-gray-500'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Projects Tab */}
      {tab === 'projects' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button className="btn-primary flex items-center gap-2" onClick={() => setShowAddProject(true)}><Plus size={16} />Add Project</button>
          </div>
          {projects.length === 0 && <div className="card text-center text-gray-400 py-10">No projects yet. Add your first project!</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map(p => {
              const techList = p.tech_stack ? p.tech_stack.split(',').map(s => s.trim()).filter(Boolean) : [];
              return (
                <div key={p.id} className="card flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-900">{p.title}</h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PROJECT_STATUS_COLORS[p.status] || PROJECT_STATUS_COLORS.completed}`}>{p.status}</span>
                      <button onClick={() => handleDeleteProject(p.id)} className="text-red-400 hover:text-red-600"><Trash2 size={15} /></button>
                    </div>
                  </div>
                  {p.description && <p className="text-sm text-gray-600">{p.description}</p>}
                  {techList.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {techList.map(t => <span key={t} className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">{t}</span>)}
                    </div>
                  )}
                  {p.project_url && (
                    <a href={p.project_url} target="_blank" rel="noreferrer" className="text-sm text-msrim-blue hover:underline flex items-center gap-1 self-start">
                      <ExternalLink size={13} /> View Project
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Achievements Tab */}
      {tab === 'achievements' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button className="btn-primary flex items-center gap-2" onClick={() => setShowAddAch(true)}><Plus size={16} />Add Achievement</button>
          </div>
          {achievements.length === 0 && <div className="card text-center text-gray-400 py-10">No achievements yet. Add certifications, awards and more!</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {achievements.map(a => (
              <div key={a.id} className="card flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ACH_TYPE_COLORS[a.type] || ACH_TYPE_COLORS.other}`}>{a.type}</span>
                    <h3 className="font-semibold text-gray-900 mt-1">{a.title}</h3>
                  </div>
                  <button onClick={() => handleDeleteAch(a.id)} className="text-red-400 hover:text-red-600 shrink-0"><Trash2 size={15} /></button>
                </div>
                {a.description && <p className="text-sm text-gray-600">{a.description}</p>}
                {a.date && <p className="text-xs text-gray-400">{new Date(a.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'long' })}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Edit Profile</h2>
              <button onClick={() => setShowEditProfile(false)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <textarea className="input w-full resize-none" rows={3} placeholder="Bio / About me" value={profileForm.bio} onChange={e => setProfileForm(f => ({ ...f, bio: e.target.value }))} />
              <input className="input w-full" placeholder="Skills (comma-separated: React, Node.js, Python)" value={profileForm.skills} onChange={e => setProfileForm(f => ({ ...f, skills: e.target.value }))} />
              <input className="input w-full" placeholder="LinkedIn URL" value={profileForm.linkedin_url} onChange={e => setProfileForm(f => ({ ...f, linkedin_url: e.target.value }))} />
              <input className="input w-full" placeholder="GitHub URL" value={profileForm.github_url} onChange={e => setProfileForm(f => ({ ...f, github_url: e.target.value }))} />
              <input className="input w-full" placeholder="Personal Website URL" value={profileForm.website_url} onChange={e => setProfileForm(f => ({ ...f, website_url: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button className="px-4 py-2 rounded-lg border text-gray-600" onClick={() => setShowEditProfile(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveProfile}>Save Profile</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Project Modal */}
      {showAddProject && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Add Project</h2>
              <button onClick={() => setShowAddProject(false)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <input className="input w-full" placeholder="Project title *" value={projForm.title} onChange={e => setProjForm(f => ({ ...f, title: e.target.value }))} />
              <textarea className="input w-full resize-none" rows={3} placeholder="Description" value={projForm.description} onChange={e => setProjForm(f => ({ ...f, description: e.target.value }))} />
              <input className="input w-full" placeholder="Tech stack (React, Node.js, MongoDB)" value={projForm.tech_stack} onChange={e => setProjForm(f => ({ ...f, tech_stack: e.target.value }))} />
              <input className="input w-full" placeholder="Project URL (GitHub / Live)" value={projForm.project_url} onChange={e => setProjForm(f => ({ ...f, project_url: e.target.value }))} />
              <select className="input w-full" value={projForm.status} onChange={e => setProjForm(f => ({ ...f, status: e.target.value }))}>
                <option value="completed">Completed</option>
                <option value="ongoing">Ongoing</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button className="px-4 py-2 rounded-lg border text-gray-600" onClick={() => setShowAddProject(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddProject}>Add Project</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Achievement Modal */}
      {showAddAch && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Add Achievement</h2>
              <button onClick={() => setShowAddAch(false)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <select className="input w-full" value={achForm.type} onChange={e => setAchForm(f => ({ ...f, type: e.target.value }))}>
                {ACH_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
              <input className="input w-full" placeholder="Title *" value={achForm.title} onChange={e => setAchForm(f => ({ ...f, title: e.target.value }))} />
              <textarea className="input w-full resize-none" rows={3} placeholder="Description / Details" value={achForm.description} onChange={e => setAchForm(f => ({ ...f, description: e.target.value }))} />
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Date</label>
                <input type="date" className="input w-full" value={achForm.date} onChange={e => setAchForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button className="px-4 py-2 rounded-lg border text-gray-600" onClick={() => setShowAddAch(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddAch}>Add Achievement</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
