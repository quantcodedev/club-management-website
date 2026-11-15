import React, { useEffect, useState } from 'react';
import { Archive, Shield, Users } from 'lucide-react';
import { api } from '../services/api';
import type { AdminOverview, AdminStudentRow, EventItem, NoticeItem, ProjectItem, ResourceItem } from '../types';

type AdminTab = 'overview' | 'students' | 'resources' | 'notices' | 'events' | 'projects';

export function AdminView() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, st, re, no, ev, pr] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminStudents(),
        api.getResources({ page: 1 }),
        api.getNotices({ includeArchived: true }),
        api.getEvents({ includeArchived: true }),
        api.getProjects(),
      ]);
      setOverview(ov);
      setStudents(st.items);
      setResources(re.items);
      setNotices(no.items);
      setEvents(ev.items);
      setProjects(pr.items);
    } catch (err: any) {
      setError(err?.message || 'Failed to load administrative records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleToggleActive = async (student: AdminStudentRow) => {
    try {
      await api.moderateStudent(student.id, { isActive: !student.isActive });
      loadAll();
    } catch (err: any) {
      setError(err?.message || 'Could not update member status.');
    }
  };

  const handleToggleRole = async (student: AdminStudentRow) => {
    try {
      await api.moderateStudent(student.id, { role: student.role === 'ADMIN' ? 'STUDENT' : 'ADMIN' });
      loadAll();
    } catch (err: any) {
      setError(err?.message || 'Could not update member role.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#DDD6C8] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Club Governance</p>
          <h2 className="font-display text-2xl font-bold text-[#171916]">Administrative Console</h2>
          <p className="text-sm text-[#5E5C54] mt-1">
            Platform metrics, member moderation, content archiving, and audit logs.
          </p>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#DDD6C8] pb-3">
        {(
          [
            ['overview', 'Overview & Audit'],
            ['students', 'Students'],
            ['resources', 'Resources'],
            ['notices', 'Notices'],
            ['events', 'Events'],
            ['projects', 'Projects'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === key ? 'bg-[#171916] text-[#F6F3EC]' : 'bg-[#EFEAE0] text-[#5E5C54] hover:text-[#171916]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="p-3.5 border border-[#D94E28] bg-[#D94E28]/10 text-sm text-[#B83A18]">{error}</div>}

      {loading ? (
        <div className="p-8 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">Loading admin console...</div>
      ) : tab === 'overview' && overview ? (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-[#FAF8F4] border border-[#DDD6C8]">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Registered Students</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">{overview.stats.totalStudents}</p>
            </div>
            <div className="p-5 bg-[#FAF8F4] border border-[#DDD6C8]">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Active Resources</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">{overview.stats.totalResources}</p>
            </div>
            <div className="p-5 bg-[#FAF8F4] border border-[#DDD6C8]">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Event Registrations</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">{overview.stats.totalRegistrations}</p>
            </div>
            <div className="p-5 bg-[#FAF8F4] border border-[#DDD6C8]">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Recruiting Projects</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                {overview.stats.openRecruitmentProjects} / {overview.stats.totalProjects}
              </p>
            </div>
          </div>

          <div className="border border-[#DDD6C8] bg-[#FAF8F4]">
            <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#171916]">Recent Platform Audit Log</h3>
              <span className="text-xs font-mono text-[#5E5C54]">Latest 20 entries</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DDD6C8] bg-[#EFEAE0] text-[#5E5C54] uppercase font-mono">
                  <tr>
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4">Actor</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDD6C8]">
                  {overview.recentActivity.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap text-[#5E5C54]">
                        {log.createdAt.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#171916] whitespace-nowrap">{log.actorName}</td>
                      <td className="py-2.5 px-4 font-mono text-[#B83A18] whitespace-nowrap">{log.action}</td>
                      <td className="py-2.5 px-4 text-[#5E5C54]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === 'students' ? (
        <div className="border border-[#DDD6C8] bg-[#FAF8F4] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DDD6C8] bg-[#EFEAE0] text-xs font-mono uppercase text-[#5E5C54]">
              <tr>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Branch &amp; Sem</th>
                <th className="py-3 px-4">Privacy</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD6C8]">
              {students.map((st) => (
                <tr key={st.id}>
                  <td className="py-3 px-4 font-semibold text-[#171916]">{st.fullName}</td>
                  <td className="py-3 px-4 text-xs text-[#5E5C54]">
                    {st.branch} · Sem {st.semester}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#5E5C54]">{st.profileVisibility}</td>
                  <td className="py-3 px-4 font-mono text-xs text-[#B83A18]">{st.role}</td>
                  <td className="py-3 px-4 font-mono text-xs">{st.isActive ? 'Active' : 'Suspended'}</td>
                  <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleRole(st)}
                      className="text-xs font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                    >
                      Toggle Role
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(st)}
                      className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
                    >
                      {st.isActive ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'resources' ? (
        <div className="border border-[#DDD6C8] bg-[#FAF8F4] divide-y divide-[#DDD6C8]">
          {resources.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#171916]">{r.title}</p>
                <p className="text-xs text-[#5E5C54]">
                  {r.subject} · Sem {r.semester} · {r.category} · By {r.uploaderName}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.archiveResource(r.id);
                  loadAll();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
            </div>
          ))}
        </div>
      ) : tab === 'notices' ? (
        <div className="border border-[#DDD6C8] bg-[#FAF8F4] divide-y divide-[#DDD6C8]">
          {notices.map((n) => (
            <div key={n.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#171916]">{n.title}</p>
                <p className="text-xs text-[#5E5C54]">
                  {n.category} · {n.visibility} · {n.status}
                </p>
              </div>
              {n.status !== 'ARCHIVED' && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.archiveNotice(n.id);
                    loadAll();
                  }}
                  className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
                >
                  Archive
                </button>
              )}
            </div>
          ))}
        </div>
      ) : tab === 'events' ? (
        <div className="border border-[#DDD6C8] bg-[#FAF8F4] divide-y divide-[#DDD6C8]">
          {events.map((e) => (
            <div key={e.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#171916]">{e.title}</p>
                <p className="text-xs text-[#5E5C54] tabular-nums">
                  {e.eventDate} · {e.registeredCount}/{e.capacity} registered · {e.status}
                </p>
              </div>
              {e.status !== 'ARCHIVED' && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.archiveEvent(e.id);
                    loadAll();
                  }}
                  className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
                >
                  Archive
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="border border-[#DDD6C8] bg-[#FAF8F4] divide-y divide-[#DDD6C8]">
          {projects.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#171916]">{p.title}</p>
                <p className="text-xs text-[#5E5C54]">
                  Lead: {p.ownerName} · {p.category} · {p.status} ·{' '}
                  {p.recruitmentOpen ? 'Recruiting' : 'Recruitment Closed'}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.archiveProject(p.id);
                  loadAll();
                }}
                className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
              >
                Archive
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
