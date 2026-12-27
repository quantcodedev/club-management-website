import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Award,
  Code2,
  ExternalLink,
  Flame,
  Info,
  Link2,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { MemberAvatar } from '../components/BrandMark';
import { EDITORIAL_EASE } from '../components/MotionPrimitives';
import { api } from '../services/api';
import type {
  AppView,
  AuthUser,
  CodingPlatformId,
  CodingPlatformMeta,
  CodingProfileItem,
  LeaderboardEntry,
} from '../types';

interface LeaderboardViewProps {
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
}

const LEADERBOARD_TABS = [
  { id: 'overall', label: 'Overall' },
  { id: 'leetcode', label: 'LeetCode' },
  { id: 'hackerrank', label: 'HackerRank' },
  { id: 'codeforces', label: 'Codeforces' },
  { id: 'github', label: 'GitHub' },
  { id: 'club', label: 'Club Activity' },
] as const;

export function LeaderboardView({ user, onNavigate }: LeaderboardViewProps) {
  const [category, setCategory] = useState<string>('overall');
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('');
  const [items, setItems] = useState<LeaderboardEntry[]>([]);
  const [myEntry, setMyEntry] = useState<LeaderboardEntry | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<CodingPlatformMeta[]>([]);
  const [myProfiles, setMyProfiles] = useState<CodingProfileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Connect & Sync Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<CodingPlatformId>('leetcode');
  const [handleInput, setHandleInput] = useState('');
  const [solvedInput, setSolvedInput] = useState('0');
  const [ratingInput, setRatingInput] = useState('0');
  const [reposInput, setReposInput] = useState('0');
  const [streakInput, setStreakInput] = useState('0');
  const [rankLabelInput, setRankLabelInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingPlatform, setSyncingPlatform] = useState<CodingPlatformId | null>(null);
  const [modalMessage, setModalMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showFormula, setShowFormula] = useState(false);

  const loadLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLeaderboard({ category, search, branch });
      setItems(res.items);
      setMyEntry(res.myEntry);
      setBranches(res.branches);
      setPlatforms(res.platforms);
    } catch (err: any) {
      setError(err?.message || 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  };

  const loadMyProfiles = async () => {
    if (!user) {
      setMyProfiles([]);
      return;
    }
    try {
      const res = await api.getMyCodingProfiles();
      setMyProfiles(res.items);
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLeaderboard();
    }, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [category, search, branch, user?.id]);

  useEffect(() => {
    loadMyProfiles();
  }, [user?.id]);

  const myProfilesByPlatform = useMemo(() => {
    const map = new Map<CodingPlatformId, CodingProfileItem>();
    for (const p of myProfiles) map.set(p.platform, p);
    return map;
  }, [myProfiles]);

  const platformMetaById = useMemo(() => {
    const map = new Map<CodingPlatformId, CodingPlatformMeta>();
    for (const p of platforms) map.set(p.id, p);
    return map;
  }, [platforms]);

  const openConnectModal = (platformId: CodingPlatformId) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    setSelectedPlatform(platformId);
    const existing = myProfilesByPlatform.get(platformId);
    setHandleInput(existing?.handle || '');
    setSolvedInput(String(existing?.solvedCount ?? 0));
    setRatingInput(String(existing?.rating ?? 0));
    setReposInput(String(existing?.reposCount ?? 0));
    setStreakInput(String(existing?.streakDays ?? 0));
    setRankLabelInput(existing?.rankLabel || '');
    setModalMessage(null);
    setModalOpen(true);
  };

  const handleSelectModalPlatform = (platformId: CodingPlatformId) => {
    setSelectedPlatform(platformId);
    const existing = myProfilesByPlatform.get(platformId);
    setHandleInput(existing?.handle || '');
    setSolvedInput(String(existing?.solvedCount ?? 0));
    setRatingInput(String(existing?.rating ?? 0));
    setReposInput(String(existing?.reposCount ?? 0));
    setStreakInput(String(existing?.streakDays ?? 0));
    setRankLabelInput(existing?.rankLabel || '');
    setModalMessage(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalMessage(null);
    try {
      const res = await api.saveCodingProfile({
        platform: selectedPlatform,
        handle: handleInput.trim(),
        solvedCount: Number(solvedInput) || 0,
        rating: Number(ratingInput) || 0,
        reposCount: Number(reposInput) || 0,
        streakDays: Number(streakInput) || 0,
        rankLabel: rankLabelInput.trim(),
      });
      setMyProfiles((prev) => {
        const next = prev.filter((p) => p.platform !== selectedPlatform);
        return [...next, res.profile];
      });
      setModalMessage({ type: 'ok', text: `Saved ${platformMetaById.get(selectedPlatform)?.name} handle.` });
      await loadLeaderboard();
    } catch (err: any) {
      setModalMessage({ type: 'err', text: err?.message || 'Could not save coding profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncPlatform = async (platformId: CodingPlatformId) => {
    setSyncingPlatform(platformId);
    setModalMessage(null);
    try {
      const res = await api.syncCodingProfile(platformId);
      setMyProfiles((prev) => {
        const next = prev.filter((p) => p.platform !== platformId);
        return [...next, res.profile];
      });
      if (selectedPlatform === platformId) {
        setSolvedInput(String(res.profile.solvedCount));
        setRatingInput(String(res.profile.rating));
        setReposInput(String(res.profile.reposCount));
        setRankLabelInput(res.profile.rankLabel);
      }
      setModalMessage({
        type: 'ok',
        text: `Synced live stats from ${platformMetaById.get(platformId)?.name}.`,
      });
      await loadLeaderboard();
    } catch (err: any) {
      setModalMessage({ type: 'err', text: err?.message || 'Live sync failed.' });
    } finally {
      setSyncingPlatform(null);
    }
  };

  const handleDeleteProfile = async (platformId: CodingPlatformId) => {
    setSaving(true);
    setModalMessage(null);
    try {
      await api.deleteCodingProfile(platformId);
      setMyProfiles((prev) => prev.filter((p) => p.platform !== platformId));
      setHandleInput('');
      setSolvedInput('0');
      setRatingInput('0');
      setReposInput('0');
      setStreakInput('0');
      setRankLabelInput('');
      setModalMessage({ type: 'ok', text: 'Platform disconnected.' });
      await loadLeaderboard();
    } catch (err: any) {
      setModalMessage({ type: 'err', text: err?.message || 'Could not remove platform.' });
    } finally {
      setSaving(false);
    }
  };

  const podium = items.slice(0, 3);
  const activeMeta = platformMetaById.get(selectedPlatform);
  const existingModalProfile = myProfilesByPlatform.get(selectedPlatform);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-12">
      {/* Header Banner */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#DDD6C8] pb-8">
        <div className="space-y-3 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-[#D94E28]">
            Arena &amp; External Platforms
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#171916] leading-[1.08]">
            Leaderboard &amp; Coding Hub
          </h1>
          <p className="text-base text-[#5E5C54] leading-relaxed">
            Jump straight into LeetCode, HackerRank, Codeforces, CodeChef, GeeksforGeeks, GitHub, AtCoder, and Kaggle.
            Connect your handles to sync verified public stats and climb the L33TL3G10N standings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#DDD6C8] bg-[#FAF8F4] text-[#171916] hover:bg-[#E9E3D8] transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4 text-[#5E5C54]" />
            <span>Scoring Formula</span>
          </button>
          <button
            type="button"
            onClick={() => openConnectModal('leetcode')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            <span>{user ? 'Connect & Sync Apps' : 'Sign In to Connect'}</span>
          </button>
        </div>
      </section>

      {/* Formula Legend Drawer */}
      <AnimatePresence>
        {showFormula && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            className="overflow-hidden"
          >
            <div className="bg-[#EFEAE0] border border-[#DDD6C8] p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[#D94E28] mb-2">
                  Club Activity XP
                </p>
                <p className="text-[#171916] leading-relaxed tabular-nums">
                  Event attended (+30) · Project built/joined (+60) · Resource shared (+45) · Discussion message (+5)
                </p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[#5D6939] mb-2">
                  Competitive Coding XP
                </p>
                <p className="text-[#171916] leading-relaxed tabular-nums">
                  Solved problems (×2) · Codeforces rating (×0.35) · LeetCode rating (×0.25) · HackerRank rating (×0.15) · Public GitHub repos (×12)
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Signed-in Personal Standing Bar */}
      {user && myEntry && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
          className="bg-[#171916] text-[#F6F3EC] border border-[#171916] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
        >
          <div className="lg:col-span-5 flex items-center gap-4">
            <div className="w-14 h-14 bg-[#D94E28] flex flex-col items-center justify-center shrink-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#FAF8F4]/80">Rank</span>
              <span className="font-display text-2xl font-bold leading-none tabular-nums">#{myEntry.rank}</span>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-xs uppercase tracking-wider text-[#A7B477]">Your Standing · {category}</p>
              <p className="font-display text-xl font-bold truncate">{myEntry.fullName}</p>
              <p className="text-xs text-[#E9E3D8]/75">
                {myProfiles.length} of {platforms.length} coding apps connected
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-[#F6F3EC]/15 pt-4 lg:pt-0 lg:pl-6 tabular-nums">
            <div>
              <p className="text-[11px] font-mono uppercase text-[#E9E3D8]/60">Total Score</p>
              <p className="font-display text-2xl font-bold text-[#F6F3EC]">{myEntry.categoryScore.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase text-[#E9E3D8]/60">Solved</p>
              <p className="font-display text-2xl font-bold text-[#A7B477]">{myEntry.totalSolved.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase text-[#E9E3D8]/60">Club XP</p>
              <p className="font-display text-2xl font-bold text-[#D94E28]">{myEntry.clubXp.toLocaleString()}</p>
            </div>
          </div>

          <div className="lg:col-span-2 flex lg:justify-end">
            <button
              type="button"
              onClick={() => openConnectModal('leetcode')}
              className="w-full lg:w-auto px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-[#FAF8F4] text-[#171916] hover:bg-[#D94E28] hover:text-[#FAF8F4] transition-colors cursor-pointer"
            >
              Manage Apps
            </button>
          </div>
        </motion.section>
      )}

      {/* External Coding Platforms Quick-Access Hub */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#5D6939]">
              External Practice Launchpad
            </p>
            <h2 className="font-display text-2xl font-bold text-[#171916] mt-1">
              Connected Coding Apps
            </h2>
          </div>
          <p className="text-xs text-[#5E5C54]">
            Direct access to problem sets, contests, and live handle syncing
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {platforms.map((p, idx) => {
            const linked = myProfilesByPlatform.get(p.id);
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.035, ease: EDITORIAL_EASE }}
                className="group bg-[#FAF8F4] border border-[#DDD6C8] hover:border-[#171916] transition-colors flex flex-col justify-between p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 flex items-center justify-center font-mono text-xs font-bold text-[#FAF8F4] shrink-0"
                        style={{ backgroundColor: p.accentHex }}
                      >
                        {p.shortCode}
                      </div>
                      <div>
                        <h3 className="font-display font-bold text-base text-[#171916] leading-tight">
                          {p.name}
                        </h3>
                        <p className="text-[11px] font-mono text-[#5E5C54]">{p.category}</p>
                      </div>
                    </div>
                    {p.supportsLiveSync && (
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#5D6939] shrink-0">
                        Live Sync
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#5E5C54] leading-relaxed">{p.tagline}</p>

                  {linked && (
                    <div className="pt-2 border-t border-[#E9E3D8] flex items-center justify-between text-xs tabular-nums">
                      <a
                        href={linked.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-semibold text-[#171916] hover:text-[#D94E28] truncate"
                      >
                        @{linked.handle}
                      </a>
                      <span className="text-[#5D6939] font-mono text-[11px] shrink-0">
                        {p.id === 'github'
                          ? `${linked.reposCount} repos`
                          : `${linked.solvedCount} solved`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#DDD6C8] flex items-center gap-2">
                  <a
                    href={linked ? linked.profileUrl : p.practiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] transition-colors"
                  >
                    <span>{linked ? 'Open Profile' : 'Launch App'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => openConnectModal(p.id)}
                    className="px-2.5 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#F6F3EC] text-[#171916] hover:border-[#171916] transition-colors cursor-pointer"
                    title={linked ? 'Edit or sync handle' : 'Connect your handle'}
                  >
                    {linked ? 'Edit' : 'Link'}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Leaderboard Section */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DDD6C8] pb-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#D94E28]" />
            <div>
              <h2 className="font-display text-2xl font-bold text-[#171916]">
                Club Standings
              </h2>
              <p className="text-xs text-[#5E5C54]">
                Ranked transparently across club contributions and connected coding profiles
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {LEADERBOARD_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`relative px-3.5 py-2 text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active ? 'text-[#171916]' : 'text-[#5E5C54] hover:text-[#171916]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId="leaderboard-tab-underline"
                      transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#D94E28]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Branch Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5E5C54] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member name, branch, or platform handle..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DDD6C8] text-[#171916] focus:outline-none focus:border-[#171916]"
            />
          </div>
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DDD6C8] text-[#171916] focus:outline-none focus:border-[#171916]"
            aria-label="Filter by branch"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="bg-[#FAF8F4] border border-[#D94E28] text-[#B83A18] p-4 text-sm">
            {error}
          </div>
        )}

        {/* Top 3 Podium */}
        {!loading && podium.length > 0 && !search && !branch && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            {podium.map((entry, idx) => {
              const orderClass = idx === 0 ? 'md:order-2 md:pb-8' : idx === 1 ? 'md:order-1' : 'md:order-3';
              const accentBg = idx === 0 ? 'bg-[#D94E28]' : idx === 1 ? 'bg-[#171916]' : 'bg-[#5D6939]';
              return (
                <motion.div
                  key={`${category}-podium-${entry.userId}`}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.08, ease: EDITORIAL_EASE }}
                  className={`${orderClass} bg-[#FAF8F4] border border-[#171916] flex flex-col`}
                >
                  <div className={`${accentBg} text-[#FAF8F4] px-5 py-2.5 flex items-center justify-between`}>
                    <span className="font-mono text-xs uppercase tracking-widest flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      Rank #{entry.rank}
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      {entry.bestStreak > 0 ? `${entry.bestStreak}d streak` : 'Active'}
                    </span>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="flex items-center gap-3.5">
                      <MemberAvatar name={entry.fullName} tone={entry.avatarTone} size="md" />
                      <div className="min-w-0">
                        <p className="font-display font-bold text-lg text-[#171916] truncate">
                          {entry.fullName}
                        </p>
                        <p className="text-xs text-[#5E5C54] truncate">
                          {entry.branch || 'Club Member'} · Sem {entry.semester}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E9E3D8] flex items-end justify-between tabular-nums">
                      <div>
                        <p className="text-[10px] font-mono uppercase tracking-wider text-[#5E5C54]">
                          {category === 'overall' ? 'Composite Score' : `${category} Score`}
                        </p>
                        <p className="font-display text-3xl font-bold text-[#171916] leading-none mt-1">
                          {entry.categoryScore.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right text-xs text-[#5E5C54]">
                        <p>{entry.totalSolved.toLocaleString()} solved</p>
                        <p>{entry.totalRepos} repos</p>
                      </div>
                    </div>

                    {entry.platforms.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {entry.platforms.slice(0, 4).map((pf) => {
                          const meta = platformMetaById.get(pf.platform);
                          return (
                            <a
                              key={pf.platform}
                              href={pf.profileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono bg-[#EFEAE0] text-[#171916] hover:bg-[#171916] hover:text-[#F6F3EC] transition-colors"
                              title={`Open ${meta?.name || pf.platform} (@${pf.handle})`}
                            >
                              <span>{meta?.shortCode || pf.platform.toUpperCase()}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Full Standings Table */}
        <div className="bg-[#FAF8F4] border border-[#DDD6C8] overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center font-mono text-sm text-[#5E5C54]">
              Loading leaderboard standings...
            </div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Code2 className="w-7 h-7 text-[#5E5C54] mx-auto" />
              <p className="font-display text-lg font-semibold text-[#171916]">
                No members match this view
              </p>
              <p className="text-sm text-[#5E5C54]">
                Try clearing filters or connect your own coding handle to appear here.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#DDD6C8] bg-[#EFEAE0] text-[11px] font-mono uppercase tracking-wider text-[#5E5C54]">
                  <th className="py-3 px-4 w-16">Rank</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Connected Apps</th>
                  <th className="py-3 px-4 text-right">Solved</th>
                  <th className="py-3 px-4 text-right">Repos</th>
                  <th className="py-3 px-4 text-right">Club XP</th>
                  <th className="py-3 px-4 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E3D8]">
                {items.map((entry) => {
                  const isMe = user?.id === entry.userId;
                  return (
                    <tr
                      key={entry.userId}
                      className={`transition-colors ${
                        isMe ? 'bg-[#F6F3EC] font-medium' : 'hover:bg-[#F6F3EC]/70'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-sm font-bold tabular-nums">
                        <span
                          className={
                            entry.rank === 1
                              ? 'text-[#D94E28]'
                              : entry.rank === 2
                              ? 'text-[#171916]'
                              : entry.rank === 3
                              ? 'text-[#5D6939]'
                              : 'text-[#5E5C54]'
                          }
                        >
                          #{entry.rank}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <MemberAvatar name={entry.fullName} tone={entry.avatarTone} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#171916] flex items-center gap-2">
                              <span className="truncate">{entry.fullName}</span>
                              {isMe && (
                                <span className="font-mono text-[10px] uppercase text-[#D94E28]">You</span>
                              )}
                            </p>
                            <p className="text-xs text-[#5E5C54] truncate">
                              {entry.branch || 'Engineering'} · Sem {entry.semester}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {entry.platforms.length === 0 ? (
                            <span className="text-xs text-[#5E5C54]">—</span>
                          ) : (
                            entry.platforms.map((pf) => {
                              const meta = platformMetaById.get(pf.platform);
                              return (
                                <a
                                  key={pf.platform}
                                  href={pf.profileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono bg-[#EFEAE0] text-[#171916] hover:bg-[#171916] hover:text-[#F6F3EC] transition-colors"
                                  title={`${meta?.name || pf.platform}: @${pf.handle} (${pf.syncSource})`}
                                >
                                  <span>{meta?.shortCode || pf.platform}</span>
                                  {pf.rating > 0 && (
                                    <span className="opacity-70 tabular-nums">{pf.rating}</span>
                                  )}
                                </a>
                              );
                            })
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm text-[#171916] tabular-nums">
                        {entry.totalSolved.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm text-[#5E5C54] tabular-nums">
                        {entry.totalRepos}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm text-[#5D6939] tabular-nums">
                        {entry.clubXp.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm font-bold text-[#171916] tabular-nums">
                        {entry.categoryScore.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Connect & Sync Coding Accounts Modal */}
      <AnimatePresence>
        {modalOpen && activeMeta && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#131411]/60 flex items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FAF8F4] border border-[#171916] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 bg-[#171916] text-[#F6F3EC] flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#A7B477]">
                    External App Integrations
                  </p>
                  <h3 className="font-display text-xl font-bold">Connect &amp; Sync Coding Profiles</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-[#E9E3D8]/70 hover:text-white cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Platform Selector Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {platforms.map((p) => {
                    const active = selectedPlatform === p.id;
                    const linked = myProfilesByPlatform.has(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectModalPlatform(p.id)}
                        className={`px-3 py-2 text-left border text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#171916] text-[#F6F3EC] border-[#171916]'
                            : 'bg-[#F6F3EC] text-[#171916] border-[#DDD6C8] hover:border-[#171916]'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono font-bold">
                          <span>{p.shortCode}</span>
                          {linked && (
                            <span className={active ? 'text-[#A7B477]' : 'text-[#5D6939]'}>●</span>
                          )}
                        </div>
                        <p className="truncate mt-0.5">{p.name}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Platform Form */}
                <form onSubmit={handleSaveProfile} className="space-y-4 border-t border-[#DDD6C8] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-lg font-bold text-[#171916]">
                        {activeMeta.name}
                      </h4>
                      <p className="text-xs text-[#5E5C54]">
                        {activeMeta.supportsLiveSync
                          ? 'Save your handle and click Sync Live Stats to fetch real public data.'
                          : 'Enter your handle and current stats manually (self-reported).'}
                      </p>
                    </div>
                    <a
                      href={activeMeta.homeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#D94E28] hover:underline"
                    >
                      <span>Open {activeMeta.name}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#5E5C54] mb-1">
                      Username / Handle
                    </label>
                    <input
                      type="text"
                      required
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder={`e.g. your_${activeMeta.id}_handle`}
                      className="w-full px-3.5 py-2 text-sm bg-[#F6F3EC] border border-[#DDD6C8] text-[#171916] focus:outline-none focus:border-[#171916]"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-mono uppercase text-[#5E5C54] mb-1">
                        Solved
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={20000}
                        value={solvedInput}
                        onChange={(e) => setSolvedInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F6F3EC] border border-[#DDD6C8] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[#5E5C54] mb-1">
                        Rating
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={6000}
                        value={ratingInput}
                        onChange={(e) => setRatingInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F6F3EC] border border-[#DDD6C8] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[#5E5C54] mb-1">
                        Repos
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={reposInput}
                        onChange={(e) => setReposInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F6F3EC] border border-[#DDD6C8] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase text-[#5E5C54] mb-1">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 text-[#D94E28]" /> Streak
                        </span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={3650}
                        value={streakInput}
                        onChange={(e) => setStreakInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F6F3EC] border border-[#DDD6C8] tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-[#5E5C54] mb-1">
                      Badge / Rank Label (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={rankLabelInput}
                      onChange={(e) => setRankLabelInput(e.target.value)}
                      placeholder="e.g. Knight, 5★ Gold, Expert"
                      className="w-full px-3.5 py-2 text-sm bg-[#F6F3EC] border border-[#DDD6C8]"
                    />
                  </div>

                  {modalMessage && (
                    <div
                      className={`p-3 text-sm border ${
                        modalMessage.type === 'ok'
                          ? 'bg-[#E9EDE0] border-[#5D6939] text-[#171916]'
                          : 'bg-[#F9ECEA] border-[#D94E28] text-[#B83A18]'
                      }`}
                    >
                      {modalMessage.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2 text-sm font-semibold bg-[#D94E28] text-[#FAF8F4] hover:bg-[#B83A18] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {saving ? 'Saving...' : 'Save Handle'}
                      </button>

                      {activeMeta.supportsLiveSync && existingModalProfile && (
                        <button
                          type="button"
                          disabled={syncingPlatform === activeMeta.id}
                          onClick={() => handleSyncPlatform(activeMeta.id)}
                          className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#5D6939] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              syncingPlatform === activeMeta.id ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{syncingPlatform === activeMeta.id ? 'Syncing...' : 'Sync Live Stats'}</span>
                        </button>
                      )}
                    </div>

                    {existingModalProfile && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteProfile(activeMeta.id)}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B83A18] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Disconnect</span>
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
