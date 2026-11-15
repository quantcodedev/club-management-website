import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Calendar, FolderGit2, Megaphone, Users } from 'lucide-react';
import { EditorialHeroGraphic, MemberAvatar } from '../components/BrandMark';
import { api } from '../services/api';
import type { AppView, AuthUser, EventItem, NetworkMember, NoticeItem, ProjectItem, ResourceItem } from '../types';

interface LandingViewProps {
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
}

export function LandingView({ user, onNavigate }: LandingViewProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [members, setMembers] = useState<NetworkMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getEvents().catch(() => ({ items: [] })),
      api.getNotices().catch(() => ({ items: [] })),
      api.getResources({ page: 1 }).catch(() => ({ items: [], total: 0 })),
      api.getProjects().catch(() => ({ items: [] })),
      api.getNetwork({ page: 1 }).catch(() => ({ items: [], total: 0 })),
    ])
      .then(([ev, no, re, pr, nw]) => {
        setEvents(ev.items.slice(0, 3));
        setNotices(no.items.slice(0, 3));
        setResources(re.items.slice(0, 4));
        setProjects(pr.items.slice(0, 3));
        setMembers(nw.items.slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="divide-y divide-[#DDD6C8]">
      {/* Hero Section: 2-Column Split + Full-Width KPI Strip */}
      <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-5">
              <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">
                University Technology Community
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06] text-[#171916] text-balance">
                Engineering guild for resources, research builds, and campus teams.
              </h1>
              <p className="text-base sm:text-lg text-[#5E5C54] max-w-2xl leading-relaxed">
                L33TL3G10N brings scattered previous-year exam archives, workshop schedules, official club notices,
                peer discovery, and student project recruitment into a single structured platform.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#D94E28] text-[#FAF8F4] text-sm font-semibold hover:bg-[#B83A18] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{user ? 'Open Member Workspace' : 'Join L33TL3G10N'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#171916] text-[#171916] text-sm font-semibold hover:bg-[#E9E3D8] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore Open Projects</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="text-sm font-medium text-[#5E5C54] hover:text-[#171916] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Read Club Charter
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <EditorialHeroGraphic />
          </div>
        </div>

        {/* Full-Width 4-Column Operational Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#DDD6C8] bg-[#FAF8F4] divide-y sm:divide-y-0 sm:divide-x divide-[#DDD6C8]">
          <div className="p-5">
            <p className="text-xs font-mono uppercase text-[#5E5C54]">Active Events</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-[#171916] tabular-nums">
              {loading ? '—' : events.length}
            </p>
            <p className="mt-0.5 text-xs text-[#5E5C54]">Workshops &amp; build sprints</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-mono uppercase text-[#5E5C54]">Academic Files</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-[#171916] tabular-nums">
              {loading ? '—' : resources.length}+
            </p>
            <p className="mt-0.5 text-xs text-[#5E5C54]">PYQs, notes &amp; lab manuals</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-mono uppercase text-[#5E5C54]">Active Projects</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-[#171916] tabular-nums">
              {loading ? '—' : projects.length}
            </p>
            <p className="mt-0.5 text-xs text-[#5E5C54]">Student-led engineering teams</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-mono uppercase text-[#5E5C54]">Network Profiles</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-[#171916] tabular-nums">
              {loading ? '—' : members.length}+
            </p>
            <p className="mt-0.5 text-xs text-[#5E5C54]">Verified peer builders</p>
          </div>
        </div>
      </section>

      {/* Featured Events & Official Notices */}
      <section className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-end justify-between border-b border-[#DDD6C8] pb-3">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Calendar</p>
              <h2 className="font-display text-2xl font-bold text-[#171916]">Upcoming Technical Events</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-sm font-medium text-[#171916] hover:text-[#D94E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>All Events</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-[#DDD6C8] border border-[#DDD6C8] bg-[#FAF8F4]">
            {events.length === 0 ? (
              <div className="p-6 text-sm text-[#5E5C54]">No upcoming events scheduled yet.</div>
            ) : (
              events.map((evt) => (
                <div key={evt.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5E5C54]">
                      <span>{evt.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{evt.eventDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{evt.venue}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#171916]">{evt.title}</h3>
                    <p className="text-sm text-[#5E5C54] line-clamp-2">{evt.summary}</p>
                  </div>
                  <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    <span className="font-mono text-xs text-[#5D6939] tabular-nums">
                      {evt.registeredCount}/{evt.capacity} seats
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('events')}
                      className="px-3.5 py-1.5 text-xs font-semibold border border-[#171916] text-[#171916] hover:bg-[#171916] hover:text-[#F6F3EC] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="flex items-end justify-between border-b border-[#DDD6C8] pb-3">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#5D6939]">Bulletins</p>
              <h2 className="font-display text-2xl font-bold text-[#171916]">Latest Notices</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-sm font-medium text-[#171916] hover:text-[#D94E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Notice Board</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {notices.length === 0 ? (
              <div className="p-6 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">
                No public announcements posted.
              </div>
            ) : (
              notices.map((n) => (
                <article key={n.id} className="p-5 border border-[#DDD6C8] bg-[#FAF8F4] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#5E5C54]">
                    <span>{n.category}</span>
                    <span className="tabular-nums">{n.publishedAt.slice(0, 10)}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#171916]">{n.title}</h3>
                  <p className="text-sm text-[#5E5C54] leading-relaxed line-clamp-2">{n.content}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Projects & Academic Resource Highlights */}
      <section className="bg-[#EFEAE0]">
        <div className="max-w-7xl mx-auto px-6 py-14 space-y-12">
          <div className="space-y-6">
            <div className="flex items-end justify-between border-b border-[#DDD6C8] pb-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Build Showcase</p>
                <h2 className="font-display text-2xl font-bold text-[#171916]">Active Club Projects &amp; Recruitment</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-sm font-medium text-[#171916] hover:text-[#D94E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>All Projects</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {projects.map((p) => (
                <div key={p.id} className="bg-[#FAF8F4] border border-[#DDD6C8] p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-mono text-[#5E5C54]">
                      <span>{p.category}</span>
                      <span className={p.recruitmentOpen ? 'text-[#B83A18] font-semibold' : 'text-[#5E5C54]'}>
                        {p.recruitmentOpen ? 'Recruiting' : p.status}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#171916]">{p.title}</h3>
                    <p className="text-sm text-[#5E5C54] leading-relaxed">{p.shortDescription}</p>
                  </div>

                  <div className="pt-4 border-t border-[#DDD6C8] flex items-center justify-between text-xs text-[#5E5C54]">
                    <span>Lead: {p.ownerName}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('projects')}
                      className="font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                    >
                      Inspect Build
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4">
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-[#171916]">Academic Resource Highlights</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
                >
                  Browse Archive
                </button>
              </div>
              <div className="divide-y divide-[#DDD6C8] border border-[#DDD6C8] bg-[#FAF8F4]">
                {resources.map((r) => (
                  <div key={r.id} className="px-4 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171916] truncate">{r.title}</p>
                      <p className="text-xs text-[#5E5C54] mt-0.5">
                        {r.subject} · Sem {r.semester} · {r.category}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#5E5C54] tabular-nums shrink-0">
                      {r.downloadCount} dl
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-[#171916]">Community Directory</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('network')}
                  className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
                >
                  Open Network
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {members.map((m) => (
                  <div key={m.id} className="p-4 border border-[#DDD6C8] bg-[#FAF8F4] flex items-start gap-3">
                    <MemberAvatar name={m.fullName} tone={m.avatarTone} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171916] truncate">{m.fullName}</p>
                      <p className="text-xs text-[#5E5C54] truncate">
                        {m.branch} · Sem {m.semester}
                      </p>
                      <p className="text-xs text-[#5D6939] mt-1 truncate">
                        {m.skills.slice(0, 3).join(' · ') || 'Club Member'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
