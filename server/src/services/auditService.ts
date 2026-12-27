import db from '../config/db.ts';
import { broadcastToUser } from '../realtime/wsServer.ts';

export function logAudit(
  actorId: number | null,
  action: string,
  entityType: string,
  entityId: number | null,
  details: string
): void {
  db.prepare(
    'INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)'
  ).run(actorId, action, entityType, entityId, details);
}

export function createNotification(
  userId: number,
  type: string,
  title: string,
  message: string,
  linkRoute = ''
): void {
  const res = db
    .prepare(
      'INSERT INTO notifications (user_id, type, title, message, link_route, is_read) VALUES (?, ?, ?, ?, ?, 0)'
    )
    .run(userId, type, title, message, linkRoute);

  const unreadRow = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(userId) as { cnt: number };

  // Push real-time notification update to any active WebSocket sessions for this user
  broadcastToUser(userId, 'notification:new', {
    id: Number(res.lastInsertRowid),
    type,
    title,
    message,
    linkRoute,
    isRead: false,
    createdAt: new Date().toISOString(),
    unreadCount: unreadRow.cnt,
  });
}
