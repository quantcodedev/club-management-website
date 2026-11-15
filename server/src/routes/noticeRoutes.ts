import { Router } from 'express';
import db from '../config/db.ts';
import { optionalAuth, requireAdmin } from '../middleware/auth.ts';
import { logAudit } from '../services/auditService.ts';
import { sanitizeString } from '../utils/validators.ts';

const router = Router();
const VALID_CATEGORIES = new Set(['Announcement', 'Exam & Academic', 'Hackathon', 'Workshop', 'Club Operations']);

router.get('/', optionalAuth, (req, res) => {
  const search = sanitizeString(req.query.search, 120).toLowerCase();
  const category = sanitizeString(req.query.category, 60);
  const includeArchived = req.query.includeArchived === '1' && req.user?.role === 'ADMIN';

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!includeArchived) {
    conditions.push("n.status = 'PUBLISHED'");
  }
  if (!req.user) {
    conditions.push("n.visibility = 'PUBLIC'");
  }
  if (category) {
    conditions.push('n.category = ?');
    params.push(category);
  }
  if (search) {
    conditions.push('(LOWER(n.title) LIKE ? OR LOWER(n.content) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT n.id, n.title, n.content, n.category, n.visibility, n.status, n.is_pinned,
              n.published_at, n.created_at, u.full_name as author_name
       FROM notices n
       JOIN users u ON u.id = n.created_by
       ${whereClause}
       ORDER BY n.is_pinned DESC, n.published_at DESC, n.id DESC`
    )
    .all(...params) as Array<{
    id: number;
    title: string;
    content: string;
    category: string;
    visibility: string;
    status: string;
    is_pinned: number;
    published_at: string;
    created_at: string;
    author_name: string;
  }>;

  res.json({
    items: rows.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      category: n.category,
      visibility: n.visibility,
      status: n.status,
      isPinned: n.is_pinned === 1,
      publishedAt: n.published_at,
      authorName: n.author_name,
    })),
  });
});

router.post('/', requireAdmin, (req, res) => {
  const title = sanitizeString(req.body?.title, 180);
  const content = sanitizeString(req.body?.content, 4000);
  const category = sanitizeString(req.body?.category, 60);
  const visibility = req.body?.visibility === 'MEMBERS' ? 'MEMBERS' : 'PUBLIC';
  const isPinned = Boolean(req.body?.isPinned) ? 1 : 0;

  if (title.length < 3 || content.length < 5 || !VALID_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Title, content, and valid category are required.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO notices (title, content, category, visibility, status, is_pinned, created_by)
       VALUES (?, ?, ?, ?, 'PUBLISHED', ?, ?)`
    )
    .run(title, content, category, visibility, isPinned, req.user!.id);

  const id = Number(result.lastInsertRowid);
  logAudit(req.user!.id, 'NOTICE_CREATE', 'notice', id, `Published notice: ${title}`);
  res.status(201).json({ id, title, content, category, visibility, isPinned: isPinned === 1 });
});

router.put('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM notices WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Notice not found.' });
    return;
  }

  const title = sanitizeString(req.body?.title, 180);
  const content = sanitizeString(req.body?.content, 4000);
  const category = sanitizeString(req.body?.category, 60);
  const visibility = req.body?.visibility === 'MEMBERS' ? 'MEMBERS' : 'PUBLIC';
  const status = req.body?.status === 'ARCHIVED' ? 'ARCHIVED' : 'PUBLISHED';
  const isPinned = Boolean(req.body?.isPinned) ? 1 : 0;

  if (title.length < 3 || content.length < 5 || !VALID_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Title, content, and valid category are required.' });
    return;
  }

  db.prepare(
    `UPDATE notices
     SET title = ?, content = ?, category = ?, visibility = ?, status = ?, is_pinned = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(title, content, category, visibility, status, isPinned, id);

  logAudit(req.user!.id, 'NOTICE_UPDATE', 'notice', id, `Updated notice (${status}): ${title}`);
  res.json({ ok: true });
});

router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, title FROM notices WHERE id = ?').get(id) as
    | { id: number; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Notice not found.' });
    return;
  }

  db.prepare("UPDATE notices SET status = 'ARCHIVED', updated_at = datetime('now') WHERE id = ?").run(id);
  logAudit(req.user!.id, 'NOTICE_ARCHIVE', 'notice', id, `Archived notice: ${existing.title}`);
  res.json({ ok: true });
});

export default router;
