import { Router } from 'express';
import db, { withTransaction } from '../config/db.ts';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { createNotification, logAudit } from '../services/auditService.ts';
import { sanitizeString } from '../utils/validators.ts';

const router = Router();

router.get('/my/registrations', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT e.id, e.title, e.summary, e.category, e.event_date, e.event_time, e.venue,
              e.registration_deadline, e.capacity, e.status as event_status,
              er.status as registration_status, er.registered_at,
              (SELECT COUNT(*) FROM event_registrations er2 WHERE er2.event_id = e.id AND er2.status = 'CONFIRMED') as registered_count
       FROM event_registrations er
       JOIN events e ON e.id = er.event_id
       WHERE er.user_id = ? AND er.status = 'CONFIRMED' AND e.status != 'ARCHIVED'
       ORDER BY e.event_date ASC`
    )
    .all(req.user!.id) as Array<{
    id: number;
    title: string;
    summary: string;
    category: string;
    event_date: string;
    event_time: string;
    venue: string;
    registration_deadline: string;
    capacity: number;
    event_status: string;
    registration_status: string;
    registered_at: string;
    registered_count: number;
  }>;

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      summary: r.summary,
      category: r.category,
      eventDate: r.event_date,
      eventTime: r.event_time,
      venue: r.venue,
      registrationDeadline: r.registration_deadline,
      capacity: r.capacity,
      eventStatus: r.event_status,
      registrationStatus: r.registration_status,
      registeredAt: r.registered_at,
      registeredCount: r.registered_count,
    })),
  });
});

router.get('/', optionalAuth, (req, res) => {
  const search = sanitizeString(req.query.search, 120).toLowerCase();
  const category = sanitizeString(req.query.category, 60);
  const includeArchived = req.query.includeArchived === '1' && req.user?.role === 'ADMIN';

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!includeArchived) {
    conditions.push("e.status != 'ARCHIVED'");
  }
  if (category) {
    conditions.push('e.category = ?');
    params.push(category);
  }
  if (search) {
    conditions.push('(LOWER(e.title) LIKE ? OR LOWER(e.summary) LIKE ? OR LOWER(e.venue) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const userId = req.user?.id || -1;

  const rows = db
    .prepare(
      `SELECT e.id, e.title, e.summary, e.description, e.category, e.event_date, e.event_time,
              e.venue, e.registration_deadline, e.capacity, e.status, e.created_at,
              (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id AND er.status = 'CONFIRMED') as registered_count,
              EXISTS(SELECT 1 FROM event_registrations er WHERE er.event_id = e.id AND er.user_id = ? AND er.status = 'CONFIRMED') as is_registered
       FROM events e
       ${whereClause}
       ORDER BY e.event_date ASC, e.id DESC`
    )
    .all(userId, ...params) as Array<{
    id: number;
    title: string;
    summary: string;
    description: string;
    category: string;
    event_date: string;
    event_time: string;
    venue: string;
    registration_deadline: string;
    capacity: number;
    status: string;
    created_at: string;
    registered_count: number;
    is_registered: number;
  }>;

  res.json({
    items: rows.map((e) => ({
      id: e.id,
      title: e.title,
      summary: e.summary,
      description: e.description,
      category: e.category,
      eventDate: e.event_date,
      eventTime: e.event_time,
      venue: e.venue,
      registrationDeadline: e.registration_deadline,
      capacity: e.capacity,
      status: e.status,
      registeredCount: e.registered_count,
      isRegistered: e.is_registered === 1,
      createdAt: e.created_at,
    })),
  });
});

router.get('/:id', optionalAuth, (req, res) => {
  const id = Number(req.params.id);
  const userId = req.user?.id || -1;
  const e = db
    .prepare(
      `SELECT e.*, u.full_name as organizer_name,
              (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id AND er.status = 'CONFIRMED') as registered_count,
              EXISTS(SELECT 1 FROM event_registrations er WHERE er.event_id = e.id AND er.user_id = ? AND er.status = 'CONFIRMED') as is_registered
       FROM events e
       JOIN users u ON u.id = e.created_by
       WHERE e.id = ? AND e.status != 'ARCHIVED'`
    )
    .get(userId, id) as
    | {
        id: number;
        title: string;
        summary: string;
        description: string;
        category: string;
        event_date: string;
        event_time: string;
        venue: string;
        registration_deadline: string;
        capacity: number;
        status: string;
        organizer_name: string;
        registered_count: number;
        is_registered: number;
      }
    | undefined;

  if (!e) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }

  res.json({
    event: {
      id: e.id,
      title: e.title,
      summary: e.summary,
      description: e.description,
      category: e.category,
      eventDate: e.event_date,
      eventTime: e.event_time,
      venue: e.venue,
      registrationDeadline: e.registration_deadline,
      capacity: e.capacity,
      status: e.status,
      organizerName: e.organizer_name,
      registeredCount: e.registered_count,
      isRegistered: e.is_registered === 1,
    },
  });
});

router.post('/', requireAdmin, (req, res) => {
  const title = sanitizeString(req.body?.title, 180);
  const summary = sanitizeString(req.body?.summary, 400);
  const description = sanitizeString(req.body?.description, 4000);
  const category = sanitizeString(req.body?.category, 60) || 'Workshop';
  const eventDate = sanitizeString(req.body?.eventDate, 30);
  const eventTime = sanitizeString(req.body?.eventTime, 60);
  const venue = sanitizeString(req.body?.venue, 180);
  const registrationDeadline = sanitizeString(req.body?.registrationDeadline, 40);
  const capacity = Math.max(1, Math.min(2000, Number(req.body?.capacity) || 50));

  if (!title || !summary || !eventDate || !eventTime || !venue || !registrationDeadline) {
    res.status(400).json({ error: 'All event schedule, venue, and deadline fields are required.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO events
       (title, summary, description, category, event_date, event_time, venue, registration_deadline, capacity, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)`
    )
    .run(title, summary, description || summary, category, eventDate, eventTime, venue, registrationDeadline, capacity, req.user!.id);

  const eventId = Number(result.lastInsertRowid);
  logAudit(req.user!.id, 'EVENT_CREATE', 'event', eventId, `Created event: ${title}`);
  res.status(201).json({ id: eventId });
});

router.put('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM events WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }

  const title = sanitizeString(req.body?.title, 180);
  const summary = sanitizeString(req.body?.summary, 400);
  const description = sanitizeString(req.body?.description, 4000);
  const category = sanitizeString(req.body?.category, 60) || 'Workshop';
  const eventDate = sanitizeString(req.body?.eventDate, 30);
  const eventTime = sanitizeString(req.body?.eventTime, 60);
  const venue = sanitizeString(req.body?.venue, 180);
  const registrationDeadline = sanitizeString(req.body?.registrationDeadline, 40);
  const capacity = Math.max(1, Math.min(2000, Number(req.body?.capacity) || 50));
  const status = ['OPEN', 'CLOSED', 'COMPLETED', 'ARCHIVED'].includes(req.body?.status)
    ? req.body.status
    : 'OPEN';

  if (!title || !summary || !eventDate || !venue) {
    res.status(400).json({ error: 'Title, summary, date, and venue are required.' });
    return;
  }

  db.prepare(
    `UPDATE events
     SET title = ?, summary = ?, description = ?, category = ?, event_date = ?, event_time = ?,
         venue = ?, registration_deadline = ?, capacity = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(title, summary, description || summary, category, eventDate, eventTime, venue, registrationDeadline, capacity, status, id);

  logAudit(req.user!.id, 'EVENT_UPDATE', 'event', id, `Updated event (${status}): ${title}`);
  res.json({ ok: true });
});

router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, title FROM events WHERE id = ?').get(id) as
    | { id: number; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  db.prepare("UPDATE events SET status = 'ARCHIVED', updated_at = datetime('now') WHERE id = ?").run(id);
  logAudit(req.user!.id, 'EVENT_ARCHIVE', 'event', id, `Archived event: ${existing.title}`);
  res.json({ ok: true });
});

router.post('/:id/register', requireAuth, (req, res) => {
  const eventId = Number(req.params.id);
  const userId = req.user!.id;

  try {
    withTransaction(() => {
      const event = db
        .prepare('SELECT id, title, status, registration_deadline, capacity FROM events WHERE id = ?')
        .get(eventId) as
        | { id: number; title: string; status: string; registration_deadline: string; capacity: number }
        | undefined;

      if (!event || event.status === 'ARCHIVED') {
        throw { status: 404, message: 'Event not found.' };
      }
      if (event.status !== 'OPEN') {
        throw { status: 400, message: 'Registration is closed for this event.' };
      }
      if (new Date(event.registration_deadline).getTime() < Date.now()) {
        throw { status: 400, message: 'The registration deadline for this event has passed.' };
      }

      const existingReg = db
        .prepare('SELECT id, status FROM event_registrations WHERE event_id = ? AND user_id = ?')
        .get(eventId, userId) as { id: number; status: string } | undefined;

      if (existingReg && existingReg.status === 'CONFIRMED') {
        throw { status: 409, message: 'You are already registered for this event.' };
      }

      const countRow = db
        .prepare("SELECT COUNT(*) as cnt FROM event_registrations WHERE event_id = ? AND status = 'CONFIRMED'")
        .get(eventId) as { cnt: number };

      if (countRow.cnt >= event.capacity) {
        throw { status: 409, message: 'Event capacity has been reached.' };
      }

      if (existingReg) {
        db.prepare(
          "UPDATE event_registrations SET status = 'CONFIRMED', registered_at = datetime('now') WHERE id = ?"
        ).run(existingReg.id);
      } else {
        db.prepare("INSERT INTO event_registrations (event_id, user_id, status) VALUES (?, ?, 'CONFIRMED')").run(
          eventId,
          userId
        );
      }

      createNotification(
        userId,
        'EVENT_REGISTERED',
        `Registered: ${event.title}`,
        `Your seat for "${event.title}" is confirmed.`,
        'events'
      );
    });

    res.status(201).json({ ok: true });
  } catch (err: any) {
    if (err?.status) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

router.delete('/:id/register', requireAuth, (req, res) => {
  const eventId = Number(req.params.id);
  const existing = db
    .prepare("SELECT id FROM event_registrations WHERE event_id = ? AND user_id = ? AND status = 'CONFIRMED'")
    .get(eventId, req.user!.id);

  if (!existing) {
    res.status(404).json({ error: 'No active registration found for this event.' });
    return;
  }

  db.prepare("UPDATE event_registrations SET status = 'CANCELLED' WHERE event_id = ? AND user_id = ?").run(
    eventId,
    req.user!.id
  );
  res.json({ ok: true });
});

router.get('/:id/attendees', requireAdmin, (req, res) => {
  const eventId = Number(req.params.id);
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, sp.branch, sp.semester, er.status, er.registered_at
       FROM event_registrations er
       JOIN users u ON u.id = er.user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE er.event_id = ? AND er.status = 'CONFIRMED'
       ORDER BY er.registered_at DESC`
    )
    .all(eventId) as Array<{
    id: number;
    full_name: string;
    branch: string;
    semester: number;
    status: string;
    registered_at: string;
  }>;

  res.json({
    items: rows.map((r) => ({
      userId: r.id,
      fullName: r.full_name,
      branch: r.branch || '',
      semester: r.semester || 1,
      status: r.status,
      registeredAt: r.registered_at,
    })),
  });
});

export default router;
