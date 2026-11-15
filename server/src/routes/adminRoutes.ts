import { Router } from 'express';
import db from '../config/db.ts';
import { requireAdmin } from '../middleware/auth.ts';
import { logAudit } from '../services/auditService.ts';

const router = Router();

router.get('/overview', requireAdmin, (_req, res) => {
  const stats = {
    totalStudents: (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'STUDENT'").get() as { c: number }).c,
    totalMembers: (db.prepare('SELECT COUNT(*) as c FROM users WHERE is_active = 1').get() as { c: number }).c,
    totalResources: (db.prepare("SELECT COUNT(*) as c FROM resources WHERE status = 'ACTIVE'").get() as { c: number }).c,
    totalNotices: (db.prepare("SELECT COUNT(*) as c FROM notices WHERE status = 'PUBLISHED'").get() as { c: number }).c,
    totalEvents: (db.prepare("SELECT COUNT(*) as c FROM events WHERE status != 'ARCHIVED'").get() as { c: number }).c,
    totalRegistrations: (
      db.prepare("SELECT COUNT(*) as c FROM event_registrations WHERE status = 'CONFIRMED'").get() as { c: number }
    ).c,
    totalProjects: (db.prepare('SELECT COUNT(*) as c FROM projects WHERE is_archived = 0').get() as { c: number }).c,
    openRecruitmentProjects: (
      db
        .prepare("SELECT COUNT(*) as c FROM projects WHERE is_archived = 0 AND recruitment_open = 1 AND status != 'Completed'")
        .get() as { c: number }
    ).c,
  };

  const recentAudit = db
    .prepare(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.details, al.created_at,
              u.full_name as actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT 20`
    )
    .all() as Array<{
    id: number;
    action: string;
    entity_type: string;
    entity_id: number | null;
    details: string;
    created_at: string;
    actor_name: string | null;
  }>;

  res.json({
    stats,
    recentActivity: recentAudit.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entity_type,
      entityId: a.entity_id,
      details: a.details,
      actorName: a.actor_name || 'System',
      createdAt: a.created_at,
    })),
  });
});

router.get('/students', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.role, u.is_active, u.created_at,
              sp.branch, sp.semester,
              COALESCE(pr.profile_visibility, 'PUBLIC') as profile_visibility
       FROM users u
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN student_privacy_settings pr ON pr.user_id = u.id
       ORDER BY u.created_at DESC, u.id ASC`
    )
    .all() as Array<{
    id: number;
    full_name: string;
    role: 'STUDENT' | 'ADMIN';
    is_active: number;
    created_at: string;
    branch: string | null;
    semester: number | null;
    profile_visibility: string;
  }>;

  // Respect student privacy: admins moderate roles & active state without unnecessarily exposing private contact emails
  res.json({
    items: rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      role: r.role,
      isActive: r.is_active === 1,
      branch: r.branch || 'Unassigned',
      semester: r.semester || 1,
      profileVisibility: r.profile_visibility,
      createdAt: r.created_at,
    })),
  });
});

router.patch('/students/:id', requireAdmin, (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT id, full_name, role, is_active FROM users WHERE id = ?').get(targetId) as
    | { id: number; full_name: string; role: 'STUDENT' | 'ADMIN'; is_active: number }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }

  if (targetId === req.user!.id && req.body?.isActive === false) {
    res.status(400).json({ error: 'You cannot deactivate your own administrator account.' });
    return;
  }
  if (targetId === req.user!.id && req.body?.role === 'STUDENT') {
    res.status(400).json({ error: 'You cannot demote your own administrator account.' });
    return;
  }

  const nextActive = typeof req.body?.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : existing.is_active;
  const nextRole = req.body?.role === 'ADMIN' || req.body?.role === 'STUDENT' ? req.body.role : existing.role;

  db.prepare("UPDATE users SET is_active = ?, role = ?, updated_at = datetime('now') WHERE id = ?").run(
    nextActive,
    nextRole,
    targetId
  );

  logAudit(
    req.user!.id,
    'MEMBER_MODERATE',
    'user',
    targetId,
    `Updated ${existing.full_name}: role=${nextRole}, active=${nextActive === 1}`
  );
  res.json({ ok: true });
});

export default router;
