import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Hash, MessageSquare, UserPlus } from 'lucide-react';
import { MemberAvatar } from '../components/BrandMark';
import {
  AnimatedCounter,
  EDITORIAL_EASE,
  ProjectCoverImage,
  Reveal,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { api } from '../services/api';
import type {
  AppView,
  AuthUser,
  EventItem,
  NetworkMember,
  NoticeItem,
  ProjectItem,
  ResourceItem,
} from '../types';

interface LandingViewProps {
  user: AuthUser | null;
  onNavigate: (view: AppView, focusProjectId?: number) => void;
}

export function LandingView({ user, onNavigate }: LandingViewProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [members, setMembers] = useState<NetworkMember[]>([]);
  const [totals, setTotals] = useState({ resources: 0, members: 0 });
  const [loading, setLoading] = useState(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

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
        setTotals({
          resources: (re as any).total ?? re.items.length,
          members: (nw as any).total ?? nw.items.length,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="divide-y divide-[#DDD6C8]">
      {/* Hero Section: Modern Student Tech Club Studio Split + KPI Strip */}
      <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-5">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, ease: EDITORIAL_EASE }}
                className="text-xs font-mono uppercase tracking-[0.2em] text-[#B83A18]"
              >
                University Technology Collective · Est. 2024
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.06, ease: EDITORIAL_EASE }}
                className="font-display text-4xl sm:text-5xl lg:text-[3.55rem] font-bold tracking-tight leading-[1.04] text-[#171916] text-balance"
              >
                Build loud. Ship real software with your campus crew.
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14, ease: EDITORIAL_EASE }}
                className="text-base sm:text-lg text-[#5E5C54] max-w-xl leading-relaxed"
              >
                L33TL3G10N unifies exam archives, hands-on workshops, live club discussion channels,
                peer discovery, and project recruitment—so teams spend time shipping, not chasing links.
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.22, ease: EDITORIAL_EASE }}
              className="flex flex-wrap items-center gap-3.5"
            >
              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#D94E28] text-[#FAF8F4] text-sm font-semibold hover:bg-[#B83A18] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{user ? 'Open Workspace' : 'Join L33TL3G10N'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('discussion')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#2E302C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Hash className="w-4 h-4 text-[#D94E28]" />
                <span>Open Discussion</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="px-2 py-2 text-sm font-medium text-[#5E5C54] hover:text-[#171916] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Browse Projects
              </button>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.58, delay: 0.1, ease: EDITORIAL_EASE }}
            className="lg:col-span-6 relative min-h-[340px] lg:min-h-[420px] bg-[#131411] border border-[#171916] overflow-hidden group"
          >
            {!heroImgFailed ? (
              <img
                src="/images/club_hero_studio.jpg"
                alt="L33TL3G10N student engineers collaborating inside the campus lab"
                onError={() => setHeroImgFailed(true)}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            ) : (
              <div className="absolute inset-0 bg-[#171916]" />
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#131411]/90 via-[#131411]/25 to-transparent"
              aria-hidden="true"
            />
            <div className="relative h-full p-6 sm:p-8 flex flex-col justify-between text-[#F6F3EC]">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-widest text-[#F6F3EC]/80">
                <span>Lab Session 04</span>
                <span className="text-[#A7B477]">Campus Build Floor</span>
              </div>
              <div className="space-y-3 border-t border-[#F6F3EC]/20 pt-4">
                <p className="font-display text-lg sm:text-xl font-semibold leading-snug max-w-md">
                  Weekly sprints across AI/ML, Web Systems, Robotics, and Cybersecurity.
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono text-[#E9E3D8]/85">
                  <span>01 · Archive</span>
                  <span>02 · Projects</span>
                  <span>03 · Discord Lounge</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Operational Strip */}
        <Reveal>
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#DDD6C8] bg-[#FAF8F4] divide-y sm:divide-y-0 sm:divide-x divide-[#DDD6C8]">
            <div className="p-5">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Active Events</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#171916]">
                {loading ? '—' : <AnimatedCounter value={events.length} />}
              </p>
              <p className="mt-0.5 text-xs text-[#5E5C54]">Workshops &amp; build sprints</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Academic Files</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#171916]">
                {loading ? '—' : <AnimatedCounter value={totals.resources || resources.length} suffix="+" />}
              </p>
              <p className="mt-0.5 text-xs text-[#5E5C54]">PYQs, notes &amp; lab manuals</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Active Builds</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#171916]">
                {loading ? '—' : <AnimatedCounter value={projects.length} />}
              </p>
              <p className="mt-0.5 text-xs text-[#5E5C54]">Recruiting student teams</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-mono uppercase text-[#5E5C54]">Club Members</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#171916]">
                {loading ? '—' : <AnimatedCounter value={totals.members || members.length} />}
              </p>
              <p className="mt-0.5 text-xs text-[#5E5C54]">Verified peer builders</p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Active Club Projects with Photography + Direct Recruit Button */}
      <section className="bg-[#EFEAE0]">
        <div className="max-w-7xl mx-auto px-6 py-14 space-y-8">
          <Reveal className="flex items-end justify-between border-b border-[#DDD6C8] pb-3 gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Build Showcase</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171916]">
                Active Club Projects &amp; Recruitment
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-sm font-semibold text-[#171916] hover:text-[#D94E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>All Projects</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </Reveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {projects.map((p) => (
              <StaggerItem key={p.id}>
                <article className="group h-full bg-[#FAF8F4] border border-[#DDD6C8] editorial-card-hover flex flex-col justify-between overflow-hidden">
                  <div>
                    <button
                      type="button"
                      onClick={() => onNavigate('projects', p.id)}
                      className="block w-full text-left cursor-pointer"
                    >
                      <ProjectCoverImage category={p.category} title={p.title} className="h-44" />
                    </button>
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#5E5C54]">{p.category}</span>
                        <span className={p.recruitmentOpen ? 'text-[#B83A18] font-semibold' : 'text-[#5D6939]'}>
                          {p.recruitmentOpen ? 'Recruiting' : p.status}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#171916]">{p.title}</h3>
                      <p className="text-sm text-[#5E5C54] leading-relaxed line-clamp-2">{p.shortDescription}</p>
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-[#DDD6C8] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#5E5C54] truncate">
                      Lead: {p.ownerName} · {p.teamSize}
                    </span>
                    {p.recruitmentOpen && !p.isOwner && !p.isMember ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('projects', p.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D94E28] text-[#FAF8F4] text-xs font-semibold hover:bg-[#B83A18] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Recruit</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate('projects', p.id)}
                        className="text-xs font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Inspect Build
                      </button>
                    )}
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Upcoming Events & Official Notices */}
      <section className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <Reveal className="lg:col-span-7 space-y-6">
          <div className="flex items-end justify-between border-b border-[#DDD6C8] pb-3">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Calendar</p>
              <h2 className="font-display text-2xl font-bold text-[#171916]">Upcoming Technical Events</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-sm font-semibold text-[#171916] hover:text-[#D94E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>All Events</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-[#DDD6C8] border border-[#DDD6C8] bg-[#FAF8F4]">
            {events.length === 0 ? (
              <div className="p-6 text-sm text-[#5E5C54]">No upcoming events scheduled yet.</div>
            ) : (
              events.map((evt) => {
                const fillPct = Math.min(100, Math.round((evt.registeredCount / Math.max(1, evt.capacity)) * 100));
                return (
                  <div
                    key={evt.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F6F3EC] transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5E5C54]">
                        <span>{evt.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{evt.eventDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{evt.venue}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#171916]">{evt.title}</h3>
                      <p className="text-sm text-[#5E5C54] line-clamp-2">{evt.summary}</p>
                      <div className="pt-1 max-w-xs space-y-1">
                        <div className="w-full h-1 bg-[#E9E3D8] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${
                              fillPct >= 90 ? 'bg-[#D94E28]' : 'bg-[#5D6939]'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>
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
                );
              })
            )}
          </div>
        </Reveal>

        <Reveal delay={0.08} className="lg:col-span-5 space-y-6">
          <div className="flex items-end justify-between border-b border-[#DDD6C8] pb-3">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#5D6939]">Bulletins</p>
              <h2 className="font-display text-2xl font-bold text-[#171916]">Latest Notices</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-sm font-semibold text-[#171916] hover:text-[#D94E28] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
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
                <article
                  key={n.id}
                  className="p-5 border border-[#DDD6C8] bg-[#FAF8F4] editorial-card-hover space-y-2"
                >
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
        </Reveal>
      </section>

      {/* Discord-Style Discussion Lounge Banner */}
      <section className="bg-[#171916] text-[#F6F3EC]">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <Reveal className="lg:col-span-7 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#A7B477]">
              Real-Time Club Channels
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Hang out, debug code, and find teammates in Discussion.
            </h2>
            <p className="text-sm sm:text-base text-[#E9E3D8]/80 max-w-xl leading-relaxed">
              Dedicated Discord-style chat channels for <span className="font-mono text-[#F6F3EC]">#general</span>,{' '}
              <span className="font-mono text-[#F6F3EC]">#ai-ml</span>,{' '}
              <span className="font-mono text-[#F6F3EC]">#web-dev</span>,{' '}
              <span className="font-mono text-[#F6F3EC]">#cybersecurity</span>, and{' '}
              <span className="font-mono text-[#F6F3EC]">#team-finder</span> with live presence, replies, and emoji reactions.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('discussion')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#D94E28] text-[#FAF8F4] text-sm font-semibold hover:bg-[#B83A18] transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Enter Discussion Lounge</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="lg:col-span-5">
            <div className="bg-[#2B2D31] border border-[#3F4147] rounded-md overflow-hidden shadow-2xl">
              <div className="px-4 py-2.5 bg-[#1E1F22] flex items-center gap-2 text-xs font-mono text-[#949BA4]">
                <Hash className="w-3.5 h-3.5 text-[#EA4D24]" />
                <span className="text-[#F2F3F5] font-semibold">team-finder</span>
                <span className="ml-auto text-[#A7B477]">LIVE</span>
              </div>
              <div className="p-4 space-y-3 text-xs text-[#DBDEE1]">
                <div className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#EA4D24] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                    AV
                  </span>
                  <p>
                    <span className="font-semibold text-[#F2F3F5]">Aanya</span> Looking for a FastAPI contributor for our campus RAG lab assistant!
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#5D6939] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                    HM
                  </span>
                  <p>
                    <span className="font-semibold text-[#EA4D24]">Harsh</span> Hit Recruit on the project card—we will review applications before Friday!
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Academic Resources & Community Preview */}
      <section className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <Reveal className="lg:col-span-6 space-y-4">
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
              <div
                key={r.id}
                className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F6F3EC] transition-colors"
              >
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
        </Reveal>

        <Reveal delay={0.08} className="lg:col-span-6 space-y-4">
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
              <div
                key={m.id}
                className="p-4 border border-[#DDD6C8] bg-[#FAF8F4] editorial-card-hover flex items-start gap-3"
              >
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
        </Reveal>
      </section>
    </div>
  );
}
