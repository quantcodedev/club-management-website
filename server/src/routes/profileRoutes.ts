import { Router } from 'express';
import db, { withTransaction } from '../config/db.ts';
import { optionalAuth, requireAuth } from '../middleware/auth.ts';
import { getNetworkMemberById, getVisibleNetworkMembers } from '../services/networkService.ts';
import { isValidEmail, isValidHttpUrl, parseStringArray, safeJsonParseArray, sanitizeString } from '../utils/validators.ts';

const router = Router();

const ALLOWED_PLATFORMS = new Set([
  'email',
  'linkedin',
  'github',
  'x',
  'telegram',
  'discord',
  'reddit',
  'portfolio',
  'website',
]);

router.get('/network', optionalAuth, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const branch = typeof req.query.branch === 'string' ? req.query.branch : '';
  const domain = typeof req.query.domain === 'string' ? req.query.domain : '';
  const semester = req.query.semester ? Number(req.query.semester) : undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const offset = (page - 1) * limit;

  const result = getVisibleNetworkMembers(req.user, {
    search,
    branch,
    domain,
    semester: Number.isFinite(semester) ? semester : undefined,
    limit,
    offset,
  });

  res.json({
    items: result.items,
    total: result.total,
    page,
    limit,
  });
});

router.get('/network/:id', optionalAuth, (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid member ID.' });
    return;
  }

  const member = getNetworkMemberById(targetId, req.user);
  if (!member) {
    res.status(404).json({ error: 'Member profile not found or restricted by privacy settings.' });
    return;
  }

  const projects = db
    .prepare(
      `SELECT DISTINCT p.id, p.title, p.short_description, p.category, p.status, p.recruitment_open, p.tech_stack
       FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       WHERE p.is_archived = 0 AND (p.owner_id = ? OR pm.user_id = ?)
       ORDER BY p.created_at DESC`
    )
    .all(targetId, targetId) as Array<{
    id: number;
    title: string;
    short_description: string;
    category: string;
    status: string;
    recruitment_open: number;
    tech_stack: string;
  }>;

  res.json({
    member,
    projects: projects.map((p) => ({
      id: p.id,
      title: p.title,
      shortDescription: p.short_description,
      category: p.category,
      status: p.status,
      recruitmentOpen: p.recruitment_open === 1,
      techStack: safeJsonParseArray(p.tech_stack),
    })),
  });
});

router.put('/profile', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const fullName = sanitizeString(req.body?.fullName, 120);
  const bio = sanitizeString(req.body?.bio, 800);
  const branch = sanitizeString(req.body?.branch, 120);
  const semester = Math.min(8, Math.max(1, Number(req.body?.semester) || 1));
  const expertise = sanitizeString(req.body?.expertise, 200);
  const currentActivities = sanitizeString(req.body?.currentActivities, 300);
  const technicalDomains = parseStringArray(req.body?.technicalDomains);
  const skills = parseStringArray(req.body?.skills);
  const interests = parseStringArray(req.body?.interests);

  const profileVisibility = ['PUBLIC', 'MEMBERS', 'PRIVATE'].includes(req.body?.profileVisibility)
    ? req.body.profileVisibility
    : 'PUBLIC';
  const showEmail = Boolean(req.body?.showEmail) ? 1 : 0;

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }

  const incomingLinks = Array.isArray(req.body?.socialLinks) ? req.body.socialLinks : [];
  for (const link of incomingLinks) {
    const platform = String(link?.platform || '').toLowerCase();
    const val = sanitizeString(link?.value, 300);
    if (!ALLOWED_PLATFORMS.has(platform)) {
      res.status(400).json({ error: `Unsupported platform: ${platform}` });
      return;
    }
    if (!val) continue;
    if (platform === 'email') {
      if (!isValidEmail(val)) {
        res.status(400).json({ error: 'Invalid contact email format in social links.' });
        return;
      }
    } else if (platform === 'discord') {
      if (val.length < 2) {
        res.status(400).json({ error: 'Discord handle or URL is too short.' });
        return;
      }
    } else if (!isValidHttpUrl(val)) {
      res.status(400).json({ error: `Invalid URL for ${platform}. Must start with http:// or https://` });
      return;
    }
  }

  withTransaction(() => {
    db.prepare("UPDATE users SET full_name = ?, updated_at = datetime('now') WHERE id = ?").run(
      fullName,
      userId
    );

    db.prepare(
      `UPDATE student_profiles
       SET bio = ?, branch = ?, semester = ?, technical_domains = ?, skills = ?, interests = ?,
           expertise = ?, current_activities = ?, updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      bio,
      branch,
      semester,
      JSON.stringify(technicalDomains),
      JSON.stringify(skills),
      JSON.stringify(interests),
      expertise,
      currentActivities,
      userId
    );

    db.prepare(
      `INSERT INTO student_privacy_settings (user_id, profile_visibility, show_email, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         profile_visibility = excluded.profile_visibility,
         show_email = excluded.show_email,
         updated_at = datetime('now')`
    ).run(userId, profileVisibility, showEmail);

    const upsertSocial = db.prepare(
      `INSERT INTO student_social_links (user_id, platform, value, is_visible, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, platform) DO UPDATE SET
         value = excluded.value,
         is_visible = excluded.is_visible,
         updated_at = datetime('now')`
    );

    for (const link of incomingLinks) {
      const platform = String(link.platform).toLowerCase();
      const val = sanitizeString(link.value, 300);
      const isVisible = link.isVisible === false ? 0 : 1;
      upsertSocial.run(userId, platform, val, isVisible);
    }
  });

  const updated = getNetworkMemberById(userId, { ...req.user!, fullName });
  res.json({ profile: updated });
});

router.get('/notifications', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, type, title, message, link_route, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 30`
    )
    .all(req.user!.id) as Array<{
    id: number;
    type: string;
    title: string;
    message: string;
    link_route: string;
    is_read: number;
    created_at: string;
  }>;

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      message: r.message,
      linkRoute: r.link_route,
      isRead: r.is_read === 1,
      createdAt: r.created_at,
    })),
  });
});

router.patch('/notifications/read', requireAuth, (req, res) => {
  const notifId = req.body?.id ? Number(req.body.id) : null;
  if (notifId) {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(notifId, req.user!.id);
  } else {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  }
  res.json({ ok: true });
});

export default router;
