import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Mail, Search, X } from 'lucide-react';
import { MemberAvatar } from '../components/BrandMark';
import { api } from '../services/api';
import type { AuthUser, NetworkMember, ProjectItem } from '../types';

const TECHNICAL_DOMAINS = [
  'Artificial Intelligence',
  'Machine Learning',
  'Web Development',
  'App Development',
  'Cybersecurity',
  'Data Science',
  'Cloud Computing',
  'Robotics',
  'Blockchain',
  'Competitive Programming',
];

const BRANCHES = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Data Science & Engineering',
  'Electrical Engineering',
  'Mechanical & Robotics',
];

const PLATFORM_LABELS: Record<string, string> = {
  email: 'Email',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  x: 'X (Twitter)',
  telegram: 'Telegram',
  discord: 'Discord',
  reddit: 'Reddit',
  portfolio: 'Portfolio',
  website: 'Website',
};

export function NetworkView({ user }: { user: AuthUser | null }) {
  const [members, setMembers] = useState<NetworkMember[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('');
  const [semester, setSemester] = useState('');
  const [domain, setDomain] = useState('');
  const [loading, setLoading] = useState(true);

  const [activeMember, setActiveMember] = useState<NetworkMember | null>(null);
  const [memberProjects, setMemberProjects] = useState<Array<Partial<ProjectItem>>>([]);

  const loadNetwork = async () => {
    setLoading(true);
    try {
      const res = await api.getNetwork({ search, branch, semester, domain, page });
      setMembers(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadNetwork();
    }, 220);
    return () => clearTimeout(timer);
  }, [page, branch, semester, domain, search]);

  const openProfile = async (id: number) => {
    const res = await api.getNetworkMember(id);
    setActiveMember(res.member);
    setMemberProjects(res.projects);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="border-b border-[#DDD6C8] pb-5">
        <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Member Directory</p>
        <h2 className="font-display text-2xl md:text-3xl font-bold text-[#171916]">Student Network</h2>
        <p className="text-sm text-[#5E5C54] mt-1">
          Discover club builders by technical skill, academic branch, or engineering domain. Privacy preferences are
          enforced server-side.
        </p>
      </div>

      {/* Search & Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          loadNetwork();
        }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#5E5C54] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, skill, interest..."
            className="w-full pl-10 pr-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
          />
        </div>

        <select
          value={branch}
          onChange={(e) => {
            setBranch(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
          aria-label="Filter by branch"
        >
          <option value="">All Branches</option>
          {BRANCHES.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          value={semester}
          onChange={(e) => {
            setSemester(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
          aria-label="Filter by semester"
        >
          <option value="">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>

        <select
          value={domain}
          onChange={(e) => {
            setDomain(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
          aria-label="Filter by domain"
        >
          <option value="">All Technical Domains</option>
          {TECHNICAL_DOMAINS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </form>

      {!user && (
        <p className="text-xs text-[#5E5C54]">
          Showing publicly listed profiles. Sign in to view member-only profiles.
        </p>
      )}

      {loading ? (
        <div className="p-8 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">Loading member directory...</div>
      ) : members.length === 0 ? (
        <div className="p-10 border border-[#DDD6C8] bg-[#FAF8F4] text-center text-sm text-[#5E5C54]">
          No student profiles match these filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((m) => (
            <article
              key={m.id}
              className="border border-[#DDD6C8] bg-[#FAF8F4] editorial-card-hover p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3.5">
                  <MemberAvatar name={m.fullName} tone={m.avatarTone} />
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-[#171916] truncate">{m.fullName}</h3>
                    <p className="text-xs text-[#5E5C54]">
                      {m.branch} · Sem {m.semester}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#5E5C54] leading-relaxed line-clamp-3">
                  {m.bio || 'L33TL3G10N student member.'}
                </p>

                {m.skills.length > 0 && (
                  <p className="text-xs text-[#171916]">
                    <span className="font-semibold text-[#5E5C54]">Skills: </span>
                    {m.skills.slice(0, 5).join(' · ')}
                  </p>
                )}

                {m.interests.length > 0 && (
                  <p className="text-xs text-[#5D6939]">
                    <span className="font-semibold">Interests: </span>
                    {m.interests.slice(0, 4).join(' · ')}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-[#DDD6C8] flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E5C54]">
                  {m.socialLinks.slice(0, 3).map((s) => (
                    <span key={s.platform} className="font-mono">
                      {PLATFORM_LABELS[s.platform] || s.platform}
                    </span>
                  ))}
                  {m.socialLinks.length === 0 && <span>No public links</span>}
                </div>
                <button
                  type="button"
                  onClick={() => openProfile(m.id)}
                  className="px-3.5 py-1.5 text-xs font-semibold border border-[#171916] text-[#171916] hover:bg-[#171916] hover:text-[#F6F3EC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  View Profile
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {total > 12 && (
        <div className="flex items-center justify-between text-xs text-[#5E5C54]">
          <span className="tabular-nums">
            Page {page} · {total} visible members
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 border border-[#DDD6C8] bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page * 12 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 border border-[#DDD6C8] bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Public Student Profile Modal */}
      {activeMember && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-2xl w-full p-6 md:p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <MemberAvatar name={activeMember.fullName} tone={activeMember.avatarTone} size="lg" />
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#171916]">{activeMember.fullName}</h3>
                  <p className="text-sm text-[#5E5C54]">
                    {activeMember.branch} · Semester {activeMember.semester}
                  </p>
                  {activeMember.expertise && (
                    <p className="text-xs font-mono text-[#B83A18] mt-1">{activeMember.expertise}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMember(null)}
                className="p-1 text-[#5E5C54] hover:text-[#171916] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54]">Biography</p>
              <p className="text-sm text-[#171916] leading-relaxed">{activeMember.bio || 'No biography provided.'}</p>
              {activeMember.currentActivities && (
                <p className="text-xs text-[#5E5C54] pt-1">
                  <span className="font-semibold text-[#171916]">Currently working on: </span>
                  {activeMember.currentActivities}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-[#DDD6C8] py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">Technical Skills</p>
                <p className="text-sm text-[#171916]">
                  {activeMember.skills.length > 0 ? activeMember.skills.join(' · ') : 'Not listed'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">Domains &amp; Interests</p>
                <p className="text-sm text-[#171916]">
                  {[...activeMember.technicalDomains, ...activeMember.interests].join(' · ') || 'Not listed'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54]">
                Consented Social &amp; Professional Links
              </p>
              <div className="flex flex-wrap gap-2.5">
                {activeMember.email && (
                  <a
                    href={`mailto:${activeMember.email}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#F6F3EC] hover:border-[#D94E28]"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#D94E28]" />
                    <span>{activeMember.email}</span>
                  </a>
                )}
                {activeMember.socialLinks.map((link) =>
                  link.platform === 'discord' ? (
                    <span
                      key={link.platform}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#F6F3EC]"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#5D6939]" />
                      <span>Discord: {link.value}</span>
                    </span>
                  ) : link.platform === 'email' ? (
                    <a
                      key={link.platform}
                      href={`mailto:${link.value}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#F6F3EC] hover:border-[#D94E28]"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#D94E28]" />
                      <span>{link.value}</span>
                    </a>
                  ) : (
                    <a
                      key={link.platform}
                      href={link.value}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#F6F3EC] hover:border-[#D94E28]"
                    >
                      <span>{PLATFORM_LABELS[link.platform] || link.platform}</span>
                      <ExternalLink className="w-3 h-3 text-[#5E5C54]" />
                    </a>
                  )
                )}
                {!activeMember.email && activeMember.socialLinks.length === 0 && (
                  <p className="text-xs text-[#5E5C54]">This member keeps contact links private.</p>
                )}
              </div>
            </div>

            {memberProjects.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#DDD6C8]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54]">
                  Projects Involved ({memberProjects.length})
                </p>
                <div className="divide-y divide-[#DDD6C8] border border-[#DDD6C8]">
                  {memberProjects.map((p) => (
                    <div key={p.id} className="p-3 bg-[#F6F3EC] flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#171916]">{p.title}</p>
                        <p className="text-xs text-[#5E5C54]">{p.category}</p>
                      </div>
                      <span className="text-xs font-mono text-[#B83A18]">{p.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
