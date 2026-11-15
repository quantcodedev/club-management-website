import db from '../config/db.ts';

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
  db.prepare(
    'INSERT INTO notifications (user_id, type, title, message, link_route, is_read) VALUES (?, ?, ?, ?, ?, 0)'
  ).run(userId, type, title, message, linkRoute);
}
