import db, { withTransaction } from './db.ts';

export function seedCodingProfilesIfEmpty(): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM coding_profiles').get() as { count: number };
  if (existing.count > 0) {
    return;
  }

  const users = db
    .prepare('SELECT id, email FROM users WHERE is_active = 1')
    .all() as Array<{ id: number; email: string }>;

  const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));

  const seedRows: Array<{
    email: string;
    platform: 'leetcode' | 'hackerrank' | 'codeforces' | 'codechef' | 'gfg' | 'github' | 'atcoder' | 'kaggle';
    handle: string;
    solved: number;
    rating: number;
    rankLabel: string;
    repos: number;
    streak: number;
  }> = [
    // Harsh Sharma (Admin / Systems Lead)
    { email: 'harsh.admin@l33tl3g10n.edu', platform: 'leetcode', handle: 'harsh_l33t', solved: 420, rating: 1845, rankLabel: 'Knight', repos: 0, streak: 34 },
    { email: 'harsh.admin@l33tl3g10n.edu', platform: 'hackerrank', handle: 'harsh_sharma', solved: 185, rating: 2150, rankLabel: '5★ Gold', repos: 0, streak: 18 },
    { email: 'harsh.admin@l33tl3g10n.edu', platform: 'codeforces', handle: 'harsh_sys', solved: 310, rating: 1624, rankLabel: 'Expert', repos: 0, streak: 12 },
    { email: 'harsh.admin@l33tl3g10n.edu', platform: 'github', handle: 'harsh-l33tl3g10n', solved: 0, rating: 0, rankLabel: 'Maintainer', repos: 38, streak: 27 },

    // Aanya Verma (ML & Full-Stack)
    { email: 'aanya.verma@l33tl3g10n.edu', platform: 'leetcode', handle: 'aanya_ml', solved: 385, rating: 1790, rankLabel: 'Knight', repos: 0, streak: 29 },
    { email: 'aanya.verma@l33tl3g10n.edu', platform: 'kaggle', handle: 'aanyaverma', solved: 24, rating: 1680, rankLabel: 'Expert', repos: 0, streak: 11 },
    { email: 'aanya.verma@l33tl3g10n.edu', platform: 'hackerrank', handle: 'aanya_verma', solved: 140, rating: 1890, rankLabel: '4★ Silver', repos: 0, streak: 9 },
    { email: 'aanya.verma@l33tl3g10n.edu', platform: 'github', handle: 'aanyaverma-ml', solved: 0, rating: 0, rankLabel: 'Builder', repos: 29, streak: 22 },

    // Meera Iyer (Security & Competitive Programming)
    { email: 'meera.iyer@l33tl3g10n.edu', platform: 'codeforces', handle: 'meera_ctf', solved: 465, rating: 1762, rankLabel: 'Expert', repos: 0, streak: 41 },
    { email: 'meera.iyer@l33tl3g10n.edu', platform: 'leetcode', handle: 'meera_sec', solved: 512, rating: 1938, rankLabel: 'Knight', repos: 0, streak: 52 },
    { email: 'meera.iyer@l33tl3g10n.edu', platform: 'codechef', handle: 'meera_iyer', solved: 230, rating: 1840, rankLabel: '4★ Coder', repos: 0, streak: 14 },
    { email: 'meera.iyer@l33tl3g10n.edu', platform: 'gfg', handle: 'meeraiyer', solved: 290, rating: 0, rankLabel: 'Top 5%', repos: 0, streak: 16 },
    { email: 'meera.iyer@l33tl3g10n.edu', platform: 'github', handle: 'meera-sec', solved: 0, rating: 0, rankLabel: 'Security Dev', repos: 24, streak: 19 },

    // Kabir Nair (Embedded & Robotics)
    { email: 'kabir.nair@l33tl3g10n.edu', platform: 'hackerrank', handle: 'kabir_ros2', solved: 162, rating: 1975, rankLabel: '5★ C++', repos: 0, streak: 15 },
    { email: 'kabir.nair@l33tl3g10n.edu', platform: 'leetcode', handle: 'kabir_nair', solved: 248, rating: 1540, rankLabel: 'Contestant', repos: 0, streak: 10 },
    { email: 'kabir.nair@l33tl3g10n.edu', platform: 'atcoder', handle: 'kabir_emb', solved: 118, rating: 1120, rankLabel: 'Green', repos: 0, streak: 6 },
    { email: 'kabir.nair@l33tl3g10n.edu', platform: 'github', handle: 'kabir-robotics', solved: 0, rating: 0, rankLabel: 'Firmware', repos: 31, streak: 21 },

    // Rohan Kulkarni (Data Science)
    { email: 'rohan.k@l33tl3g10n.edu', platform: 'leetcode', handle: 'rohan_data', solved: 214, rating: 1515, rankLabel: 'Contestant', repos: 0, streak: 14 },
    { email: 'rohan.k@l33tl3g10n.edu', platform: 'hackerrank', handle: 'rohan_sql', solved: 210, rating: 2040, rankLabel: '5★ SQL', repos: 0, streak: 21 },
    { email: 'rohan.k@l33tl3g10n.edu', platform: 'gfg', handle: 'rohankulkarni', solved: 175, rating: 0, rankLabel: 'Consistent', repos: 0, streak: 8 },
    { email: 'rohan.k@l33tl3g10n.edu', platform: 'kaggle', handle: 'rohank_ds', solved: 17, rating: 1490, rankLabel: 'Contributor', repos: 0, streak: 5 },
    { email: 'rohan.k@l33tl3g10n.edu', platform: 'github', handle: 'rohan-data', solved: 0, rating: 0, rankLabel: 'Data Dev', repos: 19, streak: 12 },
  ];

  withTransaction(() => {
    const insert = db.prepare(
      `INSERT OR IGNORE INTO coding_profiles
       (user_id, platform, handle, solved_count, rating, rank_label, repos_count, streak_days, sync_source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'MANUAL')`
    );

    for (const row of seedRows) {
      const userId = byEmail.get(row.email);
      if (!userId) continue;
      insert.run(
        userId,
        row.platform,
        row.handle,
        row.solved,
        row.rating,
        row.rankLabel,
        row.repos,
        row.streak
      );
    }
  });
}
