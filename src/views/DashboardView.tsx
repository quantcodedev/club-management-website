import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, FolderGit2, Hash, Megaphone } from 'lucide-react';
import { MemberAvatar } from '../components/BrandMark';
import { AnimatedCounter } from '../components/MotionPrimitives';
import { api } from '../services/api';
import type {
  AppView,
  AuthUser,
  EventItem,
  MyApplicationItem,
  NetworkMember,
  NoticeItem,
  ResourceItem,
} from '../types';

interface DashboardViewProps {
  user: AuthUser;
  profile: NetworkMember | null;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({ user, profile, onNavigate }: DashboardViewProps) {
  const [myEvents, setMyEvents] = useState<EventItem[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<EventItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [applications, setApplications] = useState<MyApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getMyRegistrations().catch(() => ({ items: [] })),
      api.getEvents().catch(() => ({ items: [] })),
      api.getNotices().catch(() => ({ items: [] })),
      api.getResources({ page: 1 }).catch(() => ({ items: [] })),
      api.getMyApplications().catch(() => ({ items: [] })),
    ])
      .then(([regs, evts, nots, res, apps]) => {
        setMyEvents(regs.items);
        setUpcomingEvents(evts.items.slice(0, 3));
        setNotices(nots.items.slice(0, 3));
        setResources(res.items.slice(0, 4));
        setApplications(apps.items.slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      {/* Welcome & Profile Summary */}
      <section className="bg-[#FAF8F4] border border-[#DDD6C8] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <MemberAvatar name={user.fullName} tone={profile?.avatarTone} size="lg" />
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-[#B83A18]">
              {user.role === 'ADMIN' ? 'Club Administrator' : 'Student Member'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#171916]">
              Welcome back, {user.fullName}
            </h2>
            <p className="text-sm text-[#5E5C54]">
              {profile?.branch || 'Engineering'} · Semester {profile?.semester || 1} ·{' '}
              {profile?.skills?.slice(0, 4).join(', ') || 'Complete your profile skills'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('discussion')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#2E302C] cursor-pointer whitespace-nowrap"
          >
            <Hash className="w-4 h-4 text-[#D94E28]" />
            <span>Discussion</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="px-4 py-2 text-sm font-semibold bg-[#D94E28] text-[#FAF8F4] hover:bg-[#B83A18] cursor-pointer whitespace-nowrap"
          >
            Browse Projects
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="px-4 py-2 text-sm font-medium border border-[#171916] text-[#171916] hover:bg-[#E9E3D8] cursor-pointer whitespace-nowrap"
          >
            Profile &amp; Privacy
          </button>
        </div>
      </section>

      {/* Quick Operational Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('registrations')}
          className="text-left p-5 bg-[#FAF8F4] border border-[#DDD6C8] editorial-card-hover cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5E5C54]">
            <span className="text-xs font-mono uppercase">Registered Events</span>
            <Calendar className="w-4 h-4 text-[#D94E28]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#171916]">
            {loading ? '—' : <AnimatedCounter value={myEvents.length} />}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('applications')}
          className="text-left p-5 bg-[#FAF8F4] border border-[#DDD6C8] editorial-card-hover cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5E5C54]">
            <span className="text-xs font-mono uppercase">My Applications</span>
            <FolderGit2 className="w-4 h-4 text-[#D94E28]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#171916]">
            {loading ? '—' : <AnimatedCounter value={applications.length} />}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('resources')}
          className="text-left p-5 bg-[#FAF8F4] border border-[#DDD6C8] editorial-card-hover cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5E5C54]">
            <span className="text-xs font-mono uppercase">Academic Archive</span>
            <BookOpen className="w-4 h-4 text-[#5D6939]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#171916]">
            {loading ? '—' : <AnimatedCounter value={resources.length} suffix="+" />}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notices')}
          className="text-left p-5 bg-[#FAF8F4] border border-[#DDD6C8] editorial-card-hover cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5E5C54]">
            <span className="text-xs font-mono uppercase">Active Notices</span>
            <Megaphone className="w-4 h-4 text-[#5D6939]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#171916]">
            {loading ? '—' : <AnimatedCounter value={notices.length} />}
          </p>
        </button>
      </section>

      {/* Main 2-Column Workspace Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#FAF8F4] border border-[#DDD6C8]">
            <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#171916]">Upcoming Club Events</h3>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-semibold text-[#B83A18] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-[#DDD6C8]">
              {upcomingEvents.length === 0 ? (
                <p className="p-5 text-sm text-[#5E5C54]">No upcoming events scheduled.</p>
              ) : (
                upcomingEvents.map((evt) => (
                  <div key={evt.id} className="p-5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-[#5E5C54] tabular-nums">
                        {evt.eventDate} · {evt.venue}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#171916] truncate">{evt.title}</p>
                    </div>
                    <span
                      className={`text-xs font-mono shrink-0 ${
                        evt.isRegistered ? 'text-[#5D6939] font-semibold' : 'text-[#5E5C54]'
                      }`}
                    >
                      {evt.isRegistered ? 'Registered' : `${evt.registeredCount}/${evt.capacity}`}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-[#FAF8F4] border border-[#DDD6C8]">
            <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#171916]">Recruitment Application Updates</h3>
              <button
                type="button"
                onClick={() => onNavigate('applications')}
                className="text-xs font-semibold text-[#B83A18] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Manage</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-[#DDD6C8]">
              {applications.length === 0 ? (
                <div className="p-5 flex items-center justify-between gap-4">
                  <p className="text-sm text-[#5E5C54]">You haven&apos;t applied to any project teams yet.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="text-xs font-semibold text-[#171916] underline cursor-pointer shrink-0"
                  >
                    Find Teams
                  </button>
                </div>
              ) : (
                applications.map((app) => (
                  <div key={app.id} className="p-5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171916] truncate">{app.projectTitle}</p>
                      <p className="text-xs text-[#5E5C54]">Lead: {app.ownerName}</p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#B83A18] shrink-0">
                      {app.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FAF8F4] border border-[#DDD6C8]">
            <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#171916]">Recent Announcements</h3>
              <button
                type="button"
                onClick={() => onNavigate('notices')}
                className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
              >
                All Notices
              </button>
            </div>
            <div className="divide-y divide-[#DDD6C8]">
              {notices.map((n) => (
                <div key={n.id} className="p-5 space-y-1">
                  <p className="text-xs font-mono text-[#5E5C54]">
                    {n.category} · {n.publishedAt.slice(0, 10)}
                  </p>
                  <p className="text-sm font-semibold text-[#171916]">{n.title}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#FAF8F4] border border-[#DDD6C8]">
            <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#171916]">Latest Study Materials</h3>
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
              >
                Repository
              </button>
            </div>
            <div className="divide-y divide-[#DDD6C8]">
              {resources.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#171916] truncate">{r.title}</p>
                    <p className="text-xs text-[#5E5C54]">
                      {r.subject} · Sem {r.semester}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#5E5C54] shrink-0">{r.category}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
