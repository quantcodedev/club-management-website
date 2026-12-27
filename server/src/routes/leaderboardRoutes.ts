import { Router } from 'express';
import db from '../config/db.ts';
import { optionalAuth, requireAuth } from '../middleware/auth.ts';
import { sanitizeString } from '../utils/validators.ts';

const router = Router();

export type CodingPlatformId =
  | 'leetcode'
  | 'hackerrank'
  | 'codeforces'
  | 'codechef'
  | 'gfg'
  | 'github'
  | 'atcoder'
  | 'kaggle';

interface PlatformMeta {
  id: CodingPlatformId;
  name: string;
  shortCode: string;
  tagline: string;
  category: 'DSA & Interviews' | 'Competitive' | 'Open Source' | 'Data & ML';
  homeUrl: string;
  practiceUrl: string;
  profileUrlTemplate: string;
  supportsLiveSync: boolean;
  accentHex: string;
}

const PLATFORMS: PlatformMeta[] = [
  {
    id: 'leetcode',
    name: 'LeetCode',
    shortCode: 'LC',
    tagline: 'Daily algorithm problems, interview prep lists, and weekly contests.',
    category: 'DSA & Interviews',
    homeUrl: 'https://leetcode.com',
    practiceUrl: 'https://leetcode.com/problemset/',
    profileUrlTemplate: 'https://leetcode.com/u/{handle}/',
    supportsLiveSync: true,
    accentHex: '#D94E28',
  },
  {
    id: 'hackerrank',
    name: 'HackerRank',
    shortCode: 'HR',
    tagline: 'Structured language tracks, SQL drills, and skill certifications.',
    category: 'DSA & Interviews',
    homeUrl: 'https://www.hackerrank.com',
    practiceUrl: 'https://www.hackerrank.com/dashboard',
    profileUrlTemplate: 'https://www.hackerrank.com/profile/{handle}',
    supportsLiveSync: false,
    accentHex: '#5D6939',
  },
  {
    id: 'codeforces',
    name: 'Codeforces',
    shortCode: 'CF',
    tagline: 'Rated Div. 1–4 rounds, editorials, and speed-solving gym.',
    category: 'Competitive',
    homeUrl: 'https://codeforces.com',
    practiceUrl: 'https://codeforces.com/problemset',
    profileUrlTemplate: 'https://codeforces.com/profile/{handle}',
    supportsLiveSync: true,
    accentHex: '#171916',
  },
  {
    id: 'codechef',
    name: 'CodeChef',
    shortCode: 'CC',
    tagline: 'Weekly Starters contests, DSA roadmaps, and college chapters.',
    category: 'Competitive',
    homeUrl: 'https://www.codechef.com',
    practiceUrl: 'https://www.codechef.com/practice',
    profileUrlTemplate: 'https://www.codechef.com/users/{handle}',
    supportsLiveSync: false,
    accentHex: '#7A4B2A',
  },
  {
    id: 'gfg',
    name: 'GeeksforGeeks',
    shortCode: 'GFG',
    tagline: 'Core CS notes, company-tagged problems, and Problem of the Day.',
    category: 'DSA & Interviews',
    homeUrl: 'https://www.geeksforgeeks.org',
    practiceUrl: 'https://www.geeksforgeeks.org/problem-of-the-day',
    profileUrlTemplate: 'https://www.geeksforgeeks.org/user/{handle}/',
    supportsLiveSync: false,
    accentHex: '#4E5D2D',
  },
  {
    id: 'github',
    name: 'GitHub',
    shortCode: 'GH',
    tagline: 'Open-source repositories, club projects, and commit streaks.',
    category: 'Open Source',
    homeUrl: 'https://github.com',
    practiceUrl: 'https://github.com/explore',
    profileUrlTemplate: 'https://github.com/{handle}',
    supportsLiveSync: true,
    accentHex: '#232622',
  },
  {
    id: 'atcoder',
    name: 'AtCoder',
    shortCode: 'AC',
    tagline: 'Clean algorithmic contests (ABC / ARC / AGC) with crisp tasks.',
    category: 'Competitive',
    homeUrl: 'https://atcoder.jp',
    practiceUrl: 'https://atcoder.jp/contests/',
    profileUrlTemplate: 'https://atcoder.jp/users/{handle}',
    supportsLiveSync: false,
    accentHex: '#5E5C54',
  },
  {
    id: 'kaggle',
    name: 'Kaggle',
    shortCode: 'KG',
    tagline: 'ML competitions, public notebooks, datasets, and benchmarks.',
    category: 'Data & ML',
    homeUrl: 'https://www.kaggle.com',
    practiceUrl: 'https://www.kaggle.com/competitions',
    profileUrlTemplate: 'https://www.kaggle.com/{handle}',
    supportsLiveSync: false,
    accentHex: '#B83A18',
  },
];

const PLATFORM_MAP = new Map<string, PlatformMeta>(PLATFORMS.map((p) => [p.id, p]));
const HANDLE_REGEX = /^[A-Za-z0-9_.-]{1,40}$/;

function buildProfileUrl(platformId: string, handle: string): string {
  const meta = PLATFORM_MAP.get(platformId);
  if (!meta) return '';
  return meta.profileUrlTemplate.replace('{handle}', encodeURIComponent(handle));
}

function clampNonNegativeInt(value: unknown, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.floor(n));
}

interface RawCodingRow {
  user_id: number;
  platform: CodingPlatformId;
  handle: string;
  solved_count: number;
  rating: number;
  rank_label: string;
  repos_count: number;
  streak_days: number;
  sync_source: 'SYNCED' | 'MANUAL';
  last_synced_at: string | null;
  updated_at: string;
}

function mapCodingRow(r: RawCodingRow) {
  return {
    platform: r.platform,
    handle: r.handle,
    profileUrl: buildProfileUrl(r.platform, r.handle),
    solvedCount: r.solved_count,
    rating: r.rating,
    rankLabel: r.rank_label,
    reposCount: r.repos_count,
    streakDays: r.streak_days,
    syncSource: r.sync_source,
    lastSyncedAt: r.last_synced_at,
    updatedAt: r.updated_at,
  };
}

// Public club leaderboard + platform catalog
router.get('/', optionalAuth, (req, res) => {
  const category = String(req.query.category || 'overall').toLowerCase();
  const search = sanitizeString(req.query.search, 80).toLowerCase();
  const branchFilter = sanitizeString(req.query.branch, 100);

  const isAdmin = req.user?.role === 'ADMIN';
  const isAuthed = Boolean(req.user);

  const members = db
    .prepare(
      `SELECT
         u.id,
         u.full_name,
         u.role,
         COALESCE(sp.branch, '') AS branch,
         COALESCE(sp.semester, 1) AS semester,
         COALESCE(sp.avatar_tone, '#D94E28') AS avatar_tone,
         COALESCE(ps.profile_visibility, 'PUBLIC') AS profile_visibility,
         (SELECT COUNT(*) FROM event_registrations er WHERE er.user_id = u.id AND er.status = 'CONFIRMED') AS events_count,
         (SELECT COUNT(DISTINCT p.id)
            FROM projects p
            LEFT JOIN project_members pm ON pm.project_id = p.id
            WHERE p.is_archived = 0 AND (p.owner_id = u.id OR pm.user_id = u.id)) AS projects_count,
         (SELECT COUNT(*) FROM resources r WHERE r.uploaded_by = u.id AND r.status = 'ACTIVE') AS resources_count,
         (SELECT COUNT(*) FROM discussion_messages dm WHERE dm.author_id = u.id) AS messages_count
       FROM users u
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN student_privacy_settings ps ON ps.user_id = u.id
       WHERE u.is_active = 1`
    )
    .all() as Array<{
    id: number;
    full_name: string;
    role: 'STUDENT' | 'ADMIN';
    branch: string;
    semester: number;
    avatar_tone: string;
    profile_visibility: 'PUBLIC' | 'MEMBERS' | 'PRIVATE';
    events_count: number;
    projects_count: number;
    resources_count: number;
    messages_count: number;
  }>;

  const codingRows = db
    .prepare(
      `SELECT user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days,
              sync_source, last_synced_at, updated_at
       FROM coding_profiles`
    )
    .all() as unknown as RawCodingRow[];

  const profilesByUser = new Map<number, ReturnType<typeof mapCodingRow>[]>();
  for (const row of codingRows) {
    const list = profilesByUser.get(row.user_id) || [];
    list.push(mapCodingRow(row));
    profilesByUser.set(row.user_id, list);
  }

  const branchSet = new Set<string>();

  const computed = members
    .filter((m) => {
      if (isAdmin || req.user?.id === m.id) return true;
      if (m.profile_visibility === 'PRIVATE') return false;
      if (m.profile_visibility === 'MEMBERS' && !isAuthed) return false;
      return true;
    })
    .map((m) => {
      if (m.branch) branchSet.add(m.branch);
      const platforms = profilesByUser.get(m.id) || [];
      const totalSolved = platforms.reduce((sum, p) => sum + p.solvedCount, 0);
      const totalRepos = platforms.reduce((sum, p) => sum + p.reposCount, 0);
      const bestStreak = platforms.reduce((max, p) => Math.max(max, p.streakDays), 0);

      const lc = platforms.find((p) => p.platform === 'leetcode');
      const hr = platforms.find((p) => p.platform === 'hackerrank');
      const cf = platforms.find((p) => p.platform === 'codeforces');
      const gh = platforms.find((p) => p.platform === 'github');

      const clubXp =
        m.events_count * 30 +
        m.projects_count * 60 +
        m.resources_count * 45 +
        m.messages_count * 5;

      const codingXp =
        totalSolved * 2 +
        Math.round((cf?.rating || 0) * 0.35) +
        Math.round((lc?.rating || 0) * 0.25) +
        Math.round((hr?.rating || 0) * 0.15) +
        totalRepos * 12;

      const totalScore = clubXp + codingXp;

      let categoryScore = totalScore;
      if (category === 'leetcode') {
        categoryScore = (lc?.solvedCount || 0) * 2 + Math.round((lc?.rating || 0) * 0.5);
      } else if (category === 'hackerrank') {
        categoryScore = (hr?.solvedCount || 0) * 2 + Math.round((hr?.rating || 0) * 0.4);
      } else if (category === 'codeforces') {
        categoryScore = (cf?.rating || 0) + (cf?.solvedCount || 0) * 2;
      } else if (category === 'github') {
        categoryScore = (gh?.reposCount || 0) * 15 + (gh?.streakDays || 0) * 3;
      } else if (category === 'club') {
        categoryScore = clubXp;
      }

      return {
        userId: m.id,
        fullName: m.full_name,
        role: m.role,
        branch: m.branch,
        semester: m.semester,
        avatarTone: m.avatar_tone,
        eventsCount: m.events_count,
        projectsCount: m.projects_count,
        resourcesCount: m.resources_count,
        messagesCount: m.messages_count,
        totalSolved,
        totalRepos,
        bestStreak,
        clubXp,
        codingXp,
        totalScore,
        categoryScore,
        platforms,
        rank: 0,
      };
    });

  // Sort strictly before filtering so rank reflects true standing in the chosen category
  const filteredCategory =
    category === 'leetcode' || category === 'hackerrank' || category === 'codeforces' || category === 'github'
      ? computed.filter((e) => e.platforms.some((p) => p.platform === category))
      : computed;

  filteredCategory.sort((a, b) => {
    if (b.categoryScore !== a.categoryScore) return b.categoryScore - a.categoryScore;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.fullName.localeCompare(b.fullName);
  });

  filteredCategory.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });

  const myEntry = req.user
    ? filteredCategory.find((e) => e.userId === req.user!.id) || null
    : null;

  const visibleItems = filteredCategory.filter((entry) => {
    if (branchFilter && entry.branch !== branchFilter) return false;
    if (search) {
      const hay = `${entry.fullName} ${entry.branch} ${entry.platforms.map((p) => p.handle).join(' ')}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  res.json({
    category,
    items: visibleItems,
    myEntry,
    branches: Array.from(branchSet).sort(),
    platforms: PLATFORMS,
  });
});

// Signed-in user's connected coding accounts
router.get('/me', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days,
              sync_source, last_synced_at, updated_at
       FROM coding_profiles
       WHERE user_id = ?
       ORDER BY platform ASC`
    )
    .all(req.user!.id) as unknown as RawCodingRow[];

  res.json({
    items: rows.map(mapCodingRow),
    platforms: PLATFORMS,
  });
});

// Save or update a platform handle + optional manual stats
router.put('/me', requireAuth, (req, res) => {
  const platform = String(req.body?.platform || '').toLowerCase();
  const handle = sanitizeString(req.body?.handle, 40);

  if (!PLATFORM_MAP.has(platform)) {
    res.status(400).json({ error: 'Unsupported coding platform.' });
    return;
  }
  if (!HANDLE_REGEX.test(handle)) {
    res.status(400).json({
      error: 'Enter a valid username/handle (letters, numbers, underscore, dot, or hyphen; max 40 chars).',
    });
    return;
  }

  const solvedCount = clampNonNegativeInt(req.body?.solvedCount, 20000);
  const rating = clampNonNegativeInt(req.body?.rating, 6000);
  const reposCount = clampNonNegativeInt(req.body?.reposCount, 5000);
  const streakDays = clampNonNegativeInt(req.body?.streakDays, 3650);
  const rankLabel = sanitizeString(req.body?.rankLabel, 40);

  db.prepare(
    `INSERT INTO coding_profiles
     (user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days, sync_source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'MANUAL', datetime('now'))
     ON CONFLICT(user_id, platform) DO UPDATE SET
       handle = excluded.handle,
       solved_count = excluded.solved_count,
       rating = excluded.rating,
       rank_label = excluded.rank_label,
       repos_count = excluded.repos_count,
       streak_days = excluded.streak_days,
       sync_source = 'MANUAL',
       updated_at = datetime('now')`
  ).run(req.user!.id, platform, handle, solvedCount, rating, rankLabel, reposCount, streakDays);

  const saved = db
    .prepare(
      `SELECT user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days,
              sync_source, last_synced_at, updated_at
       FROM coding_profiles
       WHERE user_id = ? AND platform = ?`
    )
    .get(req.user!.id, platform) as unknown as RawCodingRow;

  res.json({ profile: mapCodingRow(saved) });
});

// Disconnect a coding platform handle
router.delete('/me/:platform', requireAuth, (req, res) => {
  const platform = String(req.params.platform || '').toLowerCase();
  if (!PLATFORM_MAP.has(platform)) {
    res.status(400).json({ error: 'Unsupported coding platform.' });
    return;
  }
  db.prepare('DELETE FROM coding_profiles WHERE user_id = ? AND platform = ?').run(req.user!.id, platform);
  res.json({ ok: true });
});

// Real public API sync for Codeforces, LeetCode, and GitHub (strict allowlisted origins + timeout)
router.post('/me/:platform/sync', requireAuth, async (req, res) => {
  const platform = String(req.params.platform || '').toLowerCase();
  const meta = PLATFORM_MAP.get(platform);
  if (!meta) {
    res.status(400).json({ error: 'Unsupported coding platform.' });
    return;
  }
  if (!meta.supportsLiveSync) {
    res.status(400).json({
      error: `${meta.name} does not expose a public stats API. Update your solved count or rating manually.`,
    });
    return;
  }

  const existing = db
    .prepare(
      `SELECT user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days,
              sync_source, last_synced_at, updated_at
       FROM coding_profiles
       WHERE user_id = ? AND platform = ?`
    )
    .get(req.user!.id, platform) as RawCodingRow | undefined;

  if (!existing || !HANDLE_REGEX.test(existing.handle)) {
    res.status(404).json({ error: `Connect your ${meta.name} handle first before syncing.` });
    return;
  }

  const handle = existing.handle;

  try {
    let solvedCount = existing.solved_count;
    let rating = existing.rating;
    let reposCount = existing.repos_count;
    let rankLabel = existing.rank_label;

    if (platform === 'codeforces') {
      const infoRes = await fetch(
        `https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`,
        { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'L33TL3G10N-Club-Platform' } }
      );
      if (!infoRes.ok) throw new Error('Codeforces user not found or temporarily unavailable.');
      const infoData = (await infoRes.json()) as {
        status?: string;
        result?: Array<{ rating?: number; maxRating?: number; rank?: string }>;
      };
      if (infoData.status !== 'OK' || !infoData.result?.[0]) {
        throw new Error('Codeforces handle could not be verified.');
      }
      const u = infoData.result[0];
      rating = Math.max(0, Math.floor(u.rating || u.maxRating || 0));
      rankLabel = u.rank ? u.rank.charAt(0).toUpperCase() + u.rank.slice(1) : 'Unrated';

      const statusRes = await fetch(
        `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=1000`,
        { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'L33TL3G10N-Club-Platform' } }
      );
      if (statusRes.ok) {
        const statusData = (await statusRes.json()) as {
          status?: string;
          result?: Array<{ verdict?: string; problem?: { contestId?: number; index?: string; name?: string } }>;
        };
        if (statusData.status === 'OK' && Array.isArray(statusData.result)) {
          const solved = new Set<string>();
          for (const sub of statusData.result) {
            if (sub.verdict === 'OK' && sub.problem) {
              solved.add(`${sub.problem.contestId ?? ''}-${sub.problem.index ?? sub.problem.name ?? ''}`);
            }
          }
          solvedCount = solved.size;
        }
      }
    } else if (platform === 'github') {
      const ghRes = await fetch(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
        signal: AbortSignal.timeout(6000),
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'L33TL3G10N-Club-Platform',
        },
      });
      if (!ghRes.ok) throw new Error('GitHub user not found or API rate-limited.');
      const ghData = (await ghRes.json()) as { public_repos?: number; followers?: number };
      reposCount = Math.max(0, Math.floor(ghData.public_repos || 0));
      rankLabel = `${ghData.followers || 0} followers`;
    } else if (platform === 'leetcode') {
      const lcRes = await fetch('https://leetcode.com/graphql', {
        method: 'POST',
        signal: AbortSignal.timeout(6000),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'L33TL3G10N-Club-Platform',
          Referer: 'https://leetcode.com',
        },
        body: JSON.stringify({
          query: `query getUserProfile($username: String!) {
            matchedUser(username: $username) {
              submitStats: submitStatsGlobal {
                acSubmissionNum { difficulty count }
              }
            }
            userContestRanking(username: $username) {
              rating
              badge { name }
            }
          }`,
          variables: { username: handle },
        }),
      });
      if (!lcRes.ok) throw new Error('LeetCode public stats could not be reached right now.');
      const lcJson = (await lcRes.json()) as {
        data?: {
          matchedUser?: {
            submitStats?: { acSubmissionNum?: Array<{ difficulty: string; count: number }> };
          } | null;
          userContestRanking?: { rating?: number; badge?: { name?: string } | null } | null;
        };
      };
      if (!lcJson.data?.matchedUser) {
        throw new Error('LeetCode username was not found.');
      }
      const allItem = lcJson.data.matchedUser.submitStats?.acSubmissionNum?.find(
        (x) => x.difficulty === 'All'
      );
      if (allItem) solvedCount = Math.max(0, Math.floor(allItem.count));
      if (lcJson.data.userContestRanking?.rating) {
        rating = Math.max(0, Math.floor(lcJson.data.userContestRanking.rating));
      }
      rankLabel = lcJson.data.userContestRanking?.badge?.name || 'Synced';
    }

    db.prepare(
      `UPDATE coding_profiles
       SET solved_count = ?, rating = ?, repos_count = ?, rank_label = ?,
           sync_source = 'SYNCED', last_synced_at = datetime('now'), updated_at = datetime('now')
       WHERE user_id = ? AND platform = ?`
    ).run(solvedCount, rating, reposCount, rankLabel, req.user!.id, platform);

    const updated = db
      .prepare(
        `SELECT user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days,
                sync_source, last_synced_at, updated_at
         FROM coding_profiles
         WHERE user_id = ? AND platform = ?`
      )
      .get(req.user!.id, platform) as unknown as RawCodingRow;

    res.json({ profile: mapCodingRow(updated) });
  } catch (err: any) {
    res.status(502).json({
      error:
        err?.name === 'TimeoutError'
          ? `${meta.name} took too long to respond. Try again or enter your stats manually.`
          : err?.message || `Could not sync ${meta.name} stats right now.`,
    });
  }
});

export default router;
