import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FolderPlus, Mail, Search, Users, X } from 'lucide-react';
import { MemberAvatar } from '../components/BrandMark';
import { api } from '../services/api';
import type {
  AppView,
  AuthUser,
  MyApplicationItem,
  NetworkMember,
  ProjectApplicationItem,
  ProjectItem,
} from '../types';

const PROJECT_CATEGORIES = [
  'Artificial Intelligence',
  'Machine Learning',
  'Web Development',
  'Mobile Development',
  'Data Science',
  'Cybersecurity',
  'Robotics',
  'IoT',
  'Blockchain',
  'Cloud Computing',
  'Other',
];

const PROJECT_STATUSES = ['Idea', 'Planning', 'In Development', 'Testing', 'Completed'] as const;

interface ProjectsViewProps {
  user: AuthUser | null;
  profile: NetworkMember | null;
  mode?: 'discover' | 'applications';
  onNavigate: (view: AppView) => void;
  onRefreshNotifications?: () => void;
}

export function ProjectsView({
  user,
  profile,
  mode = 'discover',
  onNavigate,
  onRefreshNotifications,
}: ProjectsViewProps) {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [myApps, setMyApps] = useState<MyApplicationItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [recruitmentOnly, setRecruitmentOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Project Detail & Applications Drawer
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [ownerApps, setOwnerApps] = useState<ProjectApplicationItem[]>([]);
  const [detailTab, setDetailTab] = useState<'overview' | 'applications'>('overview');

  // Create / Edit Project Modal
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pShort, setPShort] = useState('');
  const [pDetailed, setPDetailed] = useState('');
  const [pCategory, setPCategory] = useState(PROJECT_CATEGORIES[0]);
  const [pStatus, setPStatus] = useState<(typeof PROJECT_STATUSES)[number]>('In Development');
  const [pTech, setPTech] = useState('');
  const [pRecruit, setPRecruit] = useState(true);
  const [pGithub, setPGithub] = useState('');
  const [pDemo, setPDemo] = useState('');
  const [pDocs, setPDocs] = useState('');

  // Recruitment Application Modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [appIntro, setAppIntro] = useState('');
  const [appSkills, setAppSkills] = useState('');
  const [appMotivation, setAppMotivation] = useState('');
  const [appGithub, setAppGithub] = useState('');
  const [appPortfolio, setAppPortfolio] = useState('');
  const [appConsent, setAppConsent] = useState(false);
  const [appSubmitting, setAppSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      if (mode === 'applications' && user) {
        const res = await api.getMyApplications();
        setMyApps(res.items);
      } else {
        const res = await api.getProjects({
          search,
          category,
          status: statusFilter,
          recruitment: recruitmentOnly,
        });
        setProjects(res.items);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mode, category, statusFilter, recruitmentOnly]);

  const openProjectDetail = async (id: number) => {
    setError('');
    const res = await api.getProject(id);
    setSelectedProject(res.project);
    setDetailTab('overview');
    if (res.project.isOwner || user?.role === 'ADMIN') {
      try {
        const appsRes = await api.getProjectApplications(id);
        setOwnerApps(appsRes.items);
      } catch {
        setOwnerApps([]);
      }
    } else {
      setOwnerApps([]);
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        title: pTitle,
        shortDescription: pShort,
        detailedDescription: pDetailed,
        category: pCategory,
        status: pStatus,
        techStack: pTech,
        recruitmentOpen: pRecruit,
        githubUrl: pGithub,
        liveDemoUrl: pDemo,
        docsUrl: pDocs,
      };
      if (editingId) {
        await api.updateProject(editingId, payload);
        if (selectedProject?.id === editingId) {
          await openProjectDetail(editingId);
        }
      } else {
        await api.createProject(payload);
      }
      setProjectFormOpen(false);
      setEditingId(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not save project.');
    }
  };

  const handleToggleRecruitment = async (proj: ProjectItem) => {
    await api.updateProject(proj.id, {
      title: proj.title,
      shortDescription: proj.shortDescription,
      detailedDescription: proj.detailedDescription,
      category: proj.category,
      status: proj.status,
      techStack: proj.techStack,
      recruitmentOpen: !proj.recruitmentOpen,
      githubUrl: proj.githubUrl,
      liveDemoUrl: proj.liveDemoUrl,
      docsUrl: proj.docsUrl,
    });
    await openProjectDetail(proj.id);
    loadData();
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setAppSubmitting(true);
    setError('');
    try {
      await api.applyToProject(selectedProject.id, {
        introduction: appIntro,
        skillsToContribute: appSkills,
        motivation: appMotivation,
        githubUrl: appGithub,
        portfolioUrl: appPortfolio,
        consentShareContact: appConsent,
      });
      setApplyOpen(false);
      setAppIntro('');
      setAppSkills('');
      setAppMotivation('');
      await openProjectDetail(selectedProject.id);
      onRefreshNotifications?.();
    } catch (err: any) {
      setError(err?.message || 'Application submission failed.');
    } finally {
      setAppSubmitting(false);
    }
  };

  const handleReviewApplication = async (appId: number, status: 'Under Review' | 'Accepted' | 'Rejected') => {
    if (!selectedProject) return;
    await api.reviewProjectApplication(selectedProject.id, appId, status);
    await openProjectDetail(selectedProject.id);
    setDetailTab('applications');
    loadData();
  };

  const handleWithdraw = async (appId: number) => {
    await api.withdrawApplication(appId);
    loadData();
  };

  if (mode === 'applications') {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="border-b border-[#DDD6C8] pb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Recruitment Tracker</p>
            <h2 className="font-display text-2xl font-bold text-[#171916]">My Project Applications</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="px-4 py-2 text-xs font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] cursor-pointer"
          >
            Discover Recruiting Projects
          </button>
        </div>

        {loading ? (
          <div className="p-8 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">Loading applications...</div>
        ) : myApps.length === 0 ? (
          <div className="p-10 border border-[#DDD6C8] bg-[#FAF8F4] text-center space-y-3">
            <p className="font-display text-lg font-semibold text-[#171916]">No project applications submitted yet</p>
            <p className="text-sm text-[#5E5C54]">Browse open club builds and apply to collaborate with a team.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#DDD6C8] border border-[#DDD6C8] bg-[#FAF8F4]">
            {myApps.map((app) => (
              <div key={app.id} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#5E5C54]">
                    {app.projectCategory} · Lead: {app.ownerName} · Applied {app.createdAt.slice(0, 10)}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#171916]">{app.projectTitle}</h3>
                  <p className="text-xs text-[#5E5C54]">Contribution: {app.skillsToContribute}</p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      app.status === 'Accepted'
                        ? 'text-[#5D6939]'
                        : app.status === 'Rejected'
                        ? 'text-[#B83A18]'
                        : 'text-[#171916]'
                    }`}
                  >
                    {app.status}
                  </span>
                  {(app.status === 'Pending' || app.status === 'Under Review') && (
                    <button
                      type="button"
                      onClick={() => handleWithdraw(app.id)}
                      className="text-xs text-[#B83A18] hover:underline cursor-pointer"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DDD6C8] pb-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Project Showcase</p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#171916]">
            Student Builds &amp; Team Recruitment
          </h2>
          <p className="text-sm text-[#5E5C54] mt-1">
            Publish engineering projects, open team recruitment, and collaborate across branches.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setPTitle('');
              setPShort('');
              setPDetailed('');
              setPTech('');
              setPGithub('');
              setPDemo('');
              setPDocs('');
              setPRecruit(true);
              setProjectFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D94E28] text-[#FAF8F4] text-sm font-semibold hover:bg-[#B83A18] cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Publish Project</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-4 py-2.5 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#D94E28] cursor-pointer whitespace-nowrap"
          >
            Sign In to Publish or Apply
          </button>
        )}
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadData();
        }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center"
      >
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#5E5C54] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or tech stack..."
            className="w-full pl-10 pr-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
        >
          <option value="">All Categories</option>
          {PROJECT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
        >
          <option value="">All Build Stages</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-xs font-semibold text-[#171916] cursor-pointer">
          <input
            type="checkbox"
            checked={recruitmentOnly}
            onChange={(e) => setRecruitmentOnly(e.target.checked)}
            className="accent-[#D94E28]"
          />
          <span>Recruiting Only</span>
        </label>
      </form>

      {error && <div className="p-3.5 border border-[#D94E28] bg-[#D94E28]/10 text-sm text-[#B83A18]">{error}</div>}

      {loading ? (
        <div className="p-8 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="p-10 border border-[#DDD6C8] bg-[#FAF8F4] text-center text-sm text-[#5E5C54]">
          No projects match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((p) => (
            <article key={p.id} className="border border-[#DDD6C8] bg-[#FAF8F4] flex flex-col justify-between">
              <div className="p-6 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#5E5C54]">{p.category}</span>
                  <span className={p.recruitmentOpen ? 'text-[#B83A18] font-semibold' : 'text-[#5D6939]'}>
                    {p.recruitmentOpen ? 'Recruiting' : p.status}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openProjectDetail(p.id)}
                  className="text-left font-display text-xl font-bold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                >
                  {p.title}
                </button>

                <p className="text-sm text-[#5E5C54] leading-relaxed">{p.shortDescription}</p>

                <p className="text-xs font-mono text-[#171916] pt-1">
                  {p.techStack.slice(0, 5).join(' · ') || 'Tech stack pending'}
                </p>
              </div>

              <div className="px-6 py-4 border-t border-[#DDD6C8] bg-[#F6F3EC] flex items-center justify-between text-xs">
                <span className="text-[#5E5C54] tabular-nums">
                  Lead: {p.ownerName} · {p.teamSize} {p.teamSize === 1 ? 'member' : 'members'}
                </span>
                <button
                  type="button"
                  onClick={() => openProjectDetail(p.id)}
                  className="font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                >
                  View Project
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Project Detail & Recruitment Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-3xl w-full p-6 md:p-8 space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#B83A18]">
                  {selectedProject.category} · {selectedProject.status} ·{' '}
                  {selectedProject.recruitmentOpen ? 'Recruitment Open' : 'Recruitment Closed'}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#171916] mt-1">{selectedProject.title}</h3>
                <p className="text-xs text-[#5E5C54] mt-1">
                  Project Lead: {selectedProject.ownerName} ({selectedProject.ownerBranch}, Sem{' '}
                  {selectedProject.ownerSemester})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                className="p-1 text-[#5E5C54] hover:text-[#171916] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(selectedProject.isOwner || user?.role === 'ADMIN') && (
              <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3 gap-4">
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setDetailTab('overview')}
                    className={`text-xs font-semibold pb-1 cursor-pointer ${
                      detailTab === 'overview' ? 'text-[#171916] border-b-2 border-[#D94E28]' : 'text-[#5E5C54]'
                    }`}
                  >
                    Overview &amp; Team
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('applications')}
                    className={`text-xs font-semibold pb-1 cursor-pointer ${
                      detailTab === 'applications' ? 'text-[#171916] border-b-2 border-[#D94E28]' : 'text-[#5E5C54]'
                    }`}
                  >
                    Recruitment Applications ({ownerApps.length})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {selectedProject.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => handleToggleRecruitment(selectedProject)}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#DDD6C8] bg-[#EFEAE0] cursor-pointer"
                    >
                      {selectedProject.recruitmentOpen ? 'Close Recruitment' : 'Enable Recruitment'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(selectedProject.id);
                      setPTitle(selectedProject.title);
                      setPShort(selectedProject.shortDescription);
                      setPDetailed(selectedProject.detailedDescription);
                      setPCategory(selectedProject.category);
                      setPStatus(selectedProject.status);
                      setPTech(selectedProject.techStack.join(', '));
                      setPRecruit(selectedProject.recruitmentOpen);
                      setPGithub(selectedProject.githubUrl);
                      setPDemo(selectedProject.liveDemoUrl);
                      setPDocs(selectedProject.docsUrl);
                      setProjectFormOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-[#171916] cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            )}

            {detailTab === 'overview' ? (
              <div className="space-y-5">
                <p className="text-sm text-[#171916] leading-relaxed whitespace-pre-line">
                  {selectedProject.detailedDescription}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-[#DDD6C8] py-4 text-xs">
                  <div>
                    <p className="text-[#5E5C54] font-semibold uppercase">Technologies</p>
                    <p className="font-mono text-[#171916] mt-1">
                      {selectedProject.techStack.join(' · ') || 'Not specified'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[#5E5C54] font-semibold uppercase">Project Links</p>
                    <div className="flex flex-wrap gap-3 pt-0.5">
                      {selectedProject.githubUrl && (
                        <a
                          href={selectedProject.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#B83A18] hover:underline"
                        >
                          <span>Repository</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {selectedProject.liveDemoUrl && (
                        <a
                          href={selectedProject.liveDemoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#171916] hover:underline"
                        >
                          <span>Live Demo</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {selectedProject.docsUrl && (
                        <a
                          href={selectedProject.docsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#171916] hover:underline"
                        >
                          <span>Docs</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {!selectedProject.githubUrl && !selectedProject.liveDemoUrl && !selectedProject.docsUrl && (
                        <span className="text-[#5E5C54]">No external links provided</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Team Members */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54]">
                    Team Roster ({selectedProject.members?.length || selectedProject.teamSize})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedProject.members?.map((m) => (
                      <div key={m.userId} className="p-3 border border-[#DDD6C8] bg-[#F6F3EC] flex items-center gap-3">
                        <MemberAvatar name={m.fullName} tone={m.avatarTone} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#171916] truncate">{m.fullName}</p>
                          <p className="text-xs text-[#5E5C54] truncate">
                            {m.roleLabel} · {m.branch}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recruitment Action */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#DDD6C8]">
                  {selectedProject.isOwner ? (
                    <span className="text-xs text-[#5E5C54]">You lead this project.</span>
                  ) : selectedProject.isMember ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5D6939]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>You are a member of this team</span>
                    </span>
                  ) : selectedProject.myApplication ? (
                    <span className="text-xs font-mono font-semibold text-[#B83A18]">
                      Application Status: {selectedProject.myApplication.status}
                    </span>
                  ) : selectedProject.recruitmentOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          setSelectedProject(null);
                          onNavigate('login');
                          return;
                        }
                        setAppSkills(profile?.skills.join(', ') || '');
                        setApplyOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D94E28] text-[#FAF8F4] text-xs font-bold uppercase tracking-wider hover:bg-[#B83A18] cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>Recruit Team Members — Apply to Join</span>
                    </button>
                  ) : (
                    <span className="text-xs text-[#5E5C54]">Recruitment is currently closed for this build.</span>
                  )}
                </div>
              </div>
            ) : (
              /* Owner Applications Management Tab */
              <div className="space-y-4">
                {ownerApps.length === 0 ? (
                  <p className="p-6 border border-[#DDD6C8] bg-[#F6F3EC] text-sm text-[#5E5C54]">
                    No applications received yet.
                  </p>
                ) : (
                  ownerApps.map((app) => (
                    <div key={app.id} className="p-5 border border-[#DDD6C8] bg-[#F6F3EC] space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-base font-bold text-[#171916]">{app.applicantName}</p>
                          <p className="text-xs text-[#5E5C54]">
                            {app.applicantBranch} · Sem {app.applicantSemester} · Applied {app.createdAt.slice(0, 10)}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#B83A18]">{app.status}</span>
                      </div>

                      <div className="text-xs text-[#171916] space-y-1.5">
                        <p>
                          <span className="font-semibold text-[#5E5C54]">Introduction: </span>
                          {app.introduction}
                        </p>
                        <p>
                          <span className="font-semibold text-[#5E5C54]">Contribution Skills: </span>
                          {app.skillsToContribute}
                        </p>
                        <p>
                          <span className="font-semibold text-[#5E5C54]">Motivation: </span>
                          {app.motivation}
                        </p>
                        <div className="flex flex-wrap gap-4 pt-1">
                          {app.githubUrl && (
                            <a
                              href={app.githubUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#B83A18] underline"
                            >
                              GitHub
                            </a>
                          )}
                          {app.portfolioUrl && (
                            <a
                              href={app.portfolioUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#B83A18] underline"
                            >
                              Portfolio
                            </a>
                          )}
                          <span className="text-[#5E5C54]">
                            Contact consent: {app.consentShareContact ? 'Granted' : 'Not granted'}
                          </span>
                        </div>
                      </div>

                      {app.consentedEmail && (
                        <div className="p-2.5 bg-[#FAF8F4] border border-[#5D6939] text-xs flex items-center gap-2 text-[#171916]">
                          <Mail className="w-3.5 h-3.5 text-[#5D6939]" />
                          <span>Consented Contact Email:</span>
                          <a href={`mailto:${app.consentedEmail}`} className="font-mono font-semibold underline">
                            {app.consentedEmail}
                          </a>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DDD6C8]">
                        {app.status !== 'Under Review' && app.status !== 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => handleReviewApplication(app.id, 'Under Review')}
                            className="px-3 py-1.5 text-xs font-semibold border border-[#171916] cursor-pointer"
                          >
                            Mark Under Review
                          </button>
                        )}
                        {app.status !== 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => handleReviewApplication(app.id, 'Accepted')}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#5D6939] text-[#FAF8F4] cursor-pointer"
                          >
                            Accept &amp; Add to Team
                          </button>
                        )}
                        {app.status !== 'Rejected' && app.status !== 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => handleReviewApplication(app.id, 'Rejected')}
                            className="px-3 py-1.5 text-xs font-semibold border border-[#D94E28] text-[#B83A18] cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recruitment Application Modal */}
      {applyOpen && selectedProject && (
        <div className="fixed inset-0 z-[60] bg-[#171916]/60 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3">
              <div>
                <p className="text-xs font-mono text-[#B83A18]">Team Recruitment Application</p>
                <h3 className="font-display text-lg font-bold text-[#171916]">{selectedProject.title}</h3>
              </div>
              <button type="button" onClick={() => setApplyOpen(false)} className="p-1 text-[#5E5C54] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {user && (
              <div className="p-3 bg-[#EFEAE0] border border-[#DDD6C8] text-xs space-y-0.5">
                <p className="font-semibold text-[#171916]">
                  Applying as: {user.fullName} ({profile?.branch || 'Student'}, Sem {profile?.semester || 1})
                </p>
                <p className="text-[#5E5C54]">Verified via active server session.</p>
              </div>
            )}

            <form onSubmit={handleSubmitApplication} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                  Personalized Introduction
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={appIntro}
                  onChange={(e) => setAppIntro(e.target.value)}
                  placeholder="Introduce your background and relevant experience..."
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                  Skills You Can Contribute
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={appSkills}
                  onChange={(e) => setAppSkills(e.target.value)}
                  placeholder="e.g. REST APIs, SQL schema design, React UI"
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                  Why Do You Want to Join?
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={appMotivation}
                  onChange={(e) => setAppMotivation(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                    GitHub URL (optional)
                  </label>
                  <input
                    type="url"
                    value={appGithub}
                    onChange={(e) => setAppGithub(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                    Portfolio URL (optional)
                  </label>
                  <input
                    type="url"
                    value={appPortfolio}
                    onChange={(e) => setAppPortfolio(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 bg-[#F6F3EC] border border-[#DDD6C8] text-xs text-[#171916] cursor-pointer">
                <input
                  type="checkbox"
                  checked={appConsent}
                  onChange={(e) => setAppConsent(e.target.checked)}
                  className="mt-0.5 accent-[#D94E28]"
                />
                <span>
                  I consent to sharing my account email with the project owner only if my application is accepted.
                </span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#DDD6C8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={appSubmitting}
                  className="px-5 py-2 bg-[#D94E28] text-[#FAF8F4] text-xs font-semibold hover:bg-[#B83A18] cursor-pointer"
                >
                  {appSubmitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {projectFormOpen && (
        <div className="fixed inset-0 z-[60] bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3">
              <h3 className="font-display text-lg font-bold">
                {editingId ? 'Edit Project' : 'Publish Student Project'}
              </h3>
              <button type="button" onClick={() => setProjectFormOpen(false)} className="p-1 text-[#5E5C54] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Project Title</label>
                <input
                  type="text"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Category</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    {PROJECT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Build Stage</label>
                  <select
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Short Description</label>
                <input
                  type="text"
                  required
                  minLength={10}
                  value={pShort}
                  onChange={(e) => setPShort(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                  Detailed Architecture &amp; Goals
                </label>
                <textarea
                  rows={4}
                  value={pDetailed}
                  onChange={(e) => setPDetailed(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                  Technologies / Tech Stack (comma-separated)
                </label>
                <input
                  type="text"
                  value={pTech}
                  onChange={(e) => setPTech(e.target.value)}
                  placeholder="TypeScript, Express, MySQL, Docker"
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">GitHub URL</label>
                  <input
                    type="url"
                    value={pGithub}
                    onChange={(e) => setPGithub(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Live Demo URL</label>
                  <input
                    type="url"
                    value={pDemo}
                    onChange={(e) => setPDemo(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Docs URL</label>
                  <input
                    type="url"
                    value={pDocs}
                    onChange={(e) => setPDocs(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-[#171916] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pRecruit && pStatus !== 'Completed'}
                  disabled={pStatus === 'Completed'}
                  onChange={(e) => setPRecruit(e.target.checked)}
                  className="accent-[#D94E28]"
                />
                <span>Enable team recruitment for this project</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProjectFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#DDD6C8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#171916] text-[#F6F3EC] text-xs font-semibold hover:bg-[#D94E28] cursor-pointer"
                >
                  {editingId ? 'Save Project' : 'Publish Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
