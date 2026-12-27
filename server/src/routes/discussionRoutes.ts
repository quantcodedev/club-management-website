import { Router } from 'express';
import db, { withTransaction } from '../config/db.ts';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { broadcastToAll, broadcastToChannel, getOnlineUsers } from '../realtime/wsServer.ts';
import { logAudit } from '../services/auditService.ts';
import { sanitizeString } from '../utils/validators.ts';

const router = Router();

const ALLOWED_EMOJIS = new Set(['🔥', '👍', '🚀', '❤️', '😂', '👀', '🎉', '💡']);

interface RawMessageRow {
  id: number;
  channel_id: number;
  author_id: number;
  content: string;
  reply_to_id: number | null;
  is_pinned: number;
  is_edited: number;
  created_at: string;
  updated_at: string;
  author_name: string;
  author_role: 'STUDENT' | 'ADMIN';
  author_branch: string | null;
  author_semester: number | null;
  author_tone: string | null;
  reply_author_name: string | null;
  reply_content: string | null;
}

function hydrateMessages(rows: RawMessageRow[], viewerId: number | null) {
  if (rows.length === 0) return [];
  const msgIds = rows.map((r) => r.id);
  const placeholders = msgIds.map(() => '?').join(',');
  const reactionRows = db
    .prepare(
      `SELECT message_id, emoji, user_id
       FROM discussion_reactions
       WHERE message_id IN (${placeholders})`
    )
    .all(...msgIds) as Array<{ message_id: number; emoji: string; user_id: number }>;

  const reactionsByMsg = new Map<
    number,
    Map<string, { emoji: string; count: number; reactedByMe: boolean }>
  >();

  for (const r of reactionRows) {
    let map = reactionsByMsg.get(r.message_id);
    if (!map) {
      map = new Map();
      reactionsByMsg.set(r.message_id, map);
    }
    const existing = map.get(r.emoji) || { emoji: r.emoji, count: 0, reactedByMe: false };
    existing.count += 1;
    if (viewerId && r.user_id === viewerId) existing.reactedByMe = true;
    map.set(r.emoji, existing);
  }

  return rows.map((m) => ({
    id: m.id,
    channelId: m.channel_id,
    authorId: m.author_id,
    authorName: m.author_name,
    authorRole: m.author_role,
    authorBranch: m.author_branch || 'Engineering',
    authorSemester: m.author_semester || 1,
    authorTone: m.author_tone || '#EA4D24',
    content: m.content,
    replyToId: m.reply_to_id,
    replyPreview:
      m.reply_to_id && m.reply_author_name
        ? {
            id: m.reply_to_id,
            authorName: m.reply_author_name,
            content: (m.reply_content || '').slice(0, 140),
          }
        : null,
    isPinned: m.is_pinned === 1,
    isEdited: m.is_edited === 1,
    createdAt: m.created_at,
    updatedAt: m.updated_at,
    reactions: Array.from(reactionsByMsg.get(m.id)?.values() || []),
  }));
}

function getHydratedMessageById(messageId: number, viewerId: number | null) {
  const row = db
    .prepare(
      `SELECT m.id, m.channel_id, m.author_id, m.content, m.reply_to_id,
              m.is_pinned, m.is_edited, m.created_at, m.updated_at,
              u.full_name as author_name, u.role as author_role,
              sp.branch as author_branch, sp.semester as author_semester, sp.avatar_tone as author_tone,
              ru.full_name as reply_author_name, rm.content as reply_content
       FROM discussion_messages m
       JOIN users u ON u.id = m.author_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN discussion_messages rm ON rm.id = m.reply_to_id
       LEFT JOIN users ru ON ru.id = rm.author_id
       WHERE m.id = ?`
    )
    .get(messageId) as RawMessageRow | undefined;

  if (!row) return null;
  return hydrateMessages([row], viewerId)[0];
}

router.get('/channels', optionalAuth, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.slug, c.name, c.category, c.topic, c.is_readonly, c.sort_order,
              (SELECT COUNT(*) FROM discussion_messages m WHERE m.channel_id = c.id) as message_count,
              (SELECT MAX(m.created_at) FROM discussion_messages m WHERE m.channel_id = c.id) as last_activity
       FROM discussion_channels c
       ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all() as Array<{
    id: number;
    slug: string;
    name: string;
    category: string;
    topic: string;
    is_readonly: number;
    sort_order: number;
    message_count: number;
    last_activity: string | null;
  }>;

  res.json({
    items: rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      category: c.category,
      topic: c.topic,
      isReadonly: c.is_readonly === 1,
      sortOrder: c.sort_order,
      messageCount: c.message_count,
      lastActivity: c.last_activity,
    })),
    onlineIds: getOnlineUsers().map((u) => u.id),
  });
});

router.post('/channels', requireAdmin, (req, res) => {
  const rawName = sanitizeString(req.body?.name, 40)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const category = sanitizeString(req.body?.category, 40).toUpperCase() || 'TECHNICAL';
  const topic = sanitizeString(req.body?.topic, 240);
  const isReadonly = Boolean(req.body?.isReadonly) ? 1 : 0;

  if (rawName.length < 2) {
    res.status(400).json({ error: 'Channel name must contain at least 2 alphanumeric characters.' });
    return;
  }

  const exists = db.prepare('SELECT id FROM discussion_channels WHERE slug = ?').get(rawName);
  if (exists) {
    res.status(409).json({ error: `Channel #${rawName} already exists.` });
    return;
  }

  const maxSort = db
    .prepare('SELECT COALESCE(MAX(sort_order), 30) as m FROM discussion_channels')
    .get() as { m: number };

  const result = db
    .prepare(
      `INSERT INTO discussion_channels (slug, name, category, topic, is_readonly, sort_order, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(rawName, rawName, category, topic, isReadonly, maxSort.m + 1, req.user!.id);

  const channel = {
    id: Number(result.lastInsertRowid),
    slug: rawName,
    name: rawName,
    category,
    topic,
    isReadonly: isReadonly === 1,
    sortOrder: maxSort.m + 1,
    messageCount: 0,
    lastActivity: null,
  };

  logAudit(req.user!.id, 'CHANNEL_CREATE', 'discussion_channel', channel.id, `Created #${rawName}`);
  broadcastToAll('channel:created', channel);
  res.status(201).json({ channel });
});

router.get('/members', optionalAuth, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.role, sp.branch, sp.semester, sp.avatar_tone, sp.bio
       FROM users u
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE u.is_active = 1
       ORDER BY CASE WHEN u.role = 'ADMIN' THEN 0 ELSE 1 END, u.full_name ASC`
    )
    .all() as Array<{
    id: number;
    full_name: string;
    role: 'STUDENT' | 'ADMIN';
    branch: string | null;
    semester: number | null;
    avatar_tone: string | null;
    bio: string | null;
  }>;

  const onlineSet = new Set(getOnlineUsers().map((u) => u.id));

  res.json({
    items: rows.map((m) => ({
      id: m.id,
      fullName: m.full_name,
      role: m.role,
      branch: m.branch || 'Engineering',
      semester: m.semester || 1,
      avatarTone: m.avatar_tone || '#EA4D24',
      bio: (m.bio || '').slice(0, 140),
      online: onlineSet.has(m.id),
    })),
  });
});

router.get('/channels/:slug/messages', optionalAuth, (req, res) => {
  const slug = sanitizeString(req.params.slug, 64);
  const channel = db
    .prepare('SELECT id, slug, name, category, topic, is_readonly FROM discussion_channels WHERE slug = ?')
    .get(slug) as
    | { id: number; slug: string; name: string; category: string; topic: string; is_readonly: number }
    | undefined;

  if (!channel) {
    res.status(404).json({ error: 'Channel not found.' });
    return;
  }

  const search = sanitizeString(req.query.search, 120).toLowerCase();
  const pinnedOnly = req.query.pinned === '1';

  const conditions = ['m.channel_id = ?'];
  const params: Array<string | number> = [channel.id];
  if (pinnedOnly) conditions.push('m.is_pinned = 1');
  if (search) {
    conditions.push('(LOWER(m.content) LIKE ? OR LOWER(u.full_name) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const rows = db
    .prepare(
      `SELECT m.id, m.channel_id, m.author_id, m.content, m.reply_to_id,
              m.is_pinned, m.is_edited, m.created_at, m.updated_at,
              u.full_name as author_name, u.role as author_role,
              sp.branch as author_branch, sp.semester as author_semester, sp.avatar_tone as author_tone,
              ru.full_name as reply_author_name, rm.content as reply_content
       FROM discussion_messages m
       JOIN users u ON u.id = m.author_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN discussion_messages rm ON rm.id = m.reply_to_id
       LEFT JOIN users ru ON ru.id = rm.author_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY m.id DESC
       LIMIT 100`
    )
    .all(...params) as unknown as RawMessageRow[];

  res.json({
    items: hydrateMessages(rows.reverse(), req.user?.id || null),
  });
});

router.post('/channels/:slug/messages', requireAuth, (req, res) => {
  const slug = sanitizeString(req.params.slug, 64);
  const content = sanitizeString(req.body?.content, 2000);
  const replyToId = req.body?.replyToId ? Number(req.body.replyToId) : null;

  if (!content) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const channel = db
    .prepare('SELECT id, slug, is_readonly FROM discussion_channels WHERE slug = ?')
    .get(slug) as { id: number; slug: string; is_readonly: number } | undefined;

  if (!channel) {
    res.status(404).json({ error: 'Channel not found.' });
    return;
  }
  if (channel.is_readonly === 1 && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only club administrators can post in this channel.' });
    return;
  }

  let validReplyId: number | null = null;
  if (replyToId && Number.isInteger(replyToId)) {
    const target = db
      .prepare('SELECT id FROM discussion_messages WHERE id = ? AND channel_id = ?')
      .get(replyToId, channel.id);
    if (target) validReplyId = replyToId;
  }

  const result = db
    .prepare('INSERT INTO discussion_messages (channel_id, author_id, content, reply_to_id) VALUES (?, ?, ?, ?)')
    .run(channel.id, req.user!.id, content, validReplyId);

  const msgId = Number(result.lastInsertRowid);
  const hydrated = getHydratedMessageById(msgId, null);

  if (hydrated) {
    broadcastToChannel(channel.slug, 'message:created', { channelSlug: channel.slug, message: hydrated });
  }

  res.status(201).json({
    message: getHydratedMessageById(msgId, req.user!.id),
  });
});

router.patch('/messages/:id', requireAuth, (req, res) => {
  const msgId = Number(req.params.id);
  const content = sanitizeString(req.body?.content, 2000);
  if (!content) {
    res.status(400).json({ error: 'Message content cannot be empty.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT m.id, m.author_id, c.slug as channel_slug
       FROM discussion_messages m
       JOIN discussion_channels c ON c.id = m.channel_id
       WHERE m.id = ?`
    )
    .get(msgId) as { id: number; author_id: number; channel_slug: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  if (existing.author_id !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'You can only edit your own messages.' });
    return;
  }

  db.prepare(
    "UPDATE discussion_messages SET content = ?, is_edited = 1, updated_at = datetime('now') WHERE id = ?"
  ).run(content, msgId);

  const broadcastMsg = getHydratedMessageById(msgId, null);
  if (broadcastMsg) {
    broadcastToChannel(existing.channel_slug, 'message:updated', {
      channelSlug: existing.channel_slug,
      message: broadcastMsg,
    });
  }

  res.json({ message: getHydratedMessageById(msgId, req.user!.id) });
});

router.delete('/messages/:id', requireAuth, (req, res) => {
  const msgId = Number(req.params.id);
  const existing = db
    .prepare(
      `SELECT m.id, m.author_id, c.slug as channel_slug
       FROM discussion_messages m
       JOIN discussion_channels c ON c.id = m.channel_id
       WHERE m.id = ?`
    )
    .get(msgId) as { id: number; author_id: number; channel_slug: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  if (existing.author_id !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'You do not have permission to delete this message.' });
    return;
  }

  db.prepare('DELETE FROM discussion_messages WHERE id = ?').run(msgId);
  broadcastToChannel(existing.channel_slug, 'message:deleted', {
    channelSlug: existing.channel_slug,
    messageId: msgId,
  });

  res.json({ ok: true });
});

router.post('/messages/:id/reactions', requireAuth, (req, res) => {
  const msgId = Number(req.params.id);
  const emoji = sanitizeString(req.body?.emoji, 10);

  if (!ALLOWED_EMOJIS.has(emoji)) {
    res.status(400).json({ error: 'Unsupported reaction emoji.' });
    return;
  }

  const existingMsg = db
    .prepare(
      `SELECT m.id, c.slug as channel_slug
       FROM discussion_messages m
       JOIN discussion_channels c ON c.id = m.channel_id
       WHERE m.id = ?`
    )
    .get(msgId) as { id: number; channel_slug: string } | undefined;

  if (!existingMsg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }

  withTransaction(() => {
    const existing = db
      .prepare('SELECT id FROM discussion_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
      .get(msgId, req.user!.id, emoji) as { id: number } | undefined;

    if (existing) {
      db.prepare('DELETE FROM discussion_reactions WHERE id = ?').run(existing.id);
    } else {
      db.prepare('INSERT INTO discussion_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)').run(
        msgId,
        req.user!.id,
        emoji
      );
    }
  });

  const reactionRows = db
    .prepare('SELECT emoji, COUNT(*) as count FROM discussion_reactions WHERE message_id = ? GROUP BY emoji')
    .all(msgId) as Array<{ emoji: string; count: number }>;

  const myRows = db
    .prepare('SELECT emoji FROM discussion_reactions WHERE message_id = ? AND user_id = ?')
    .all(msgId, req.user!.id) as Array<{ emoji: string }>;
  const mySet = new Set(myRows.map((r) => r.emoji));

  broadcastToChannel(existingMsg.channel_slug, 'message:reacted', {
    channelSlug: existingMsg.channel_slug,
    messageId: msgId,
    reactions: reactionRows.map((r) => ({ emoji: r.emoji, count: r.count })),
  });

  res.json({
    reactions: reactionRows.map((r) => ({
      emoji: r.emoji,
      count: r.count,
      reactedByMe: mySet.has(r.emoji),
    })),
  });
});

router.patch('/messages/:id/pin', requireAdmin, (req, res) => {
  const msgId = Number(req.params.id);
  const existing = db
    .prepare(
      `SELECT m.id, m.is_pinned, c.slug as channel_slug
       FROM discussion_messages m
       JOIN discussion_channels c ON c.id = m.channel_id
       WHERE m.id = ?`
    )
    .get(msgId) as { id: number; is_pinned: number; channel_slug: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }

  const nextPinned = existing.is_pinned === 1 ? 0 : 1;
  db.prepare('UPDATE discussion_messages SET is_pinned = ? WHERE id = ?').run(nextPinned, msgId);

  broadcastToChannel(existing.channel_slug, 'message:pinned', {
    channelSlug: existing.channel_slug,
    messageId: msgId,
    isPinned: nextPinned === 1,
  });

  res.json({ isPinned: nextPinned === 1 });
});

export default router;
