import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db, { withTransaction } from '../config/db.ts';
import { authRateLimit, createSession, destroySession, optionalAuth, requireAuth } from '../middleware/auth.ts';
import { logAudit } from '../services/auditService.ts';
import { getNetworkMemberById } from '../services/networkService.ts';
import { isValidEmail, sanitizeString } from '../utils/validators.ts';

const router = Router();

router.post('/register', authRateLimit, (req, res) => {
  const fullName = sanitizeString(req.body?.fullName, 120);
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const branch = sanitizeString(req.body?.branch, 120) || 'Computer Science & Engineering';
  const semester = Math.min(8, Math.max(1, Number(req.body?.semester) || 1));

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid university email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const tones = ['#D94E28', '#5D6939', '#171916', '#B83A18', '#5E5C54'];
  const tone = tones[Math.floor(Math.random() * tones.length)];

  const newUserId = withTransaction(() => {
    const result = db
      .prepare('INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)')
      .run(fullName, email, passwordHash, 'STUDENT');
    const userId = Number(result.lastInsertRowid);

    db.prepare(
      `INSERT INTO student_profiles (user_id, bio, branch, semester, technical_domains, skills, interests, avatar_tone)
       VALUES (?, '', ?, ?, '[]', '[]', '[]', ?)`
    ).run(userId, branch, semester, tone);

    db.prepare(
      'INSERT INTO student_privacy_settings (user_id, profile_visibility, show_email) VALUES (?, ?, 0)'
    ).run(userId, 'PUBLIC');

    logAudit(userId, 'STUDENT_REGISTER', 'user', userId, `Registered student account (${branch}, Sem ${semester})`);
    return userId;
  });

  createSession(res, newUserId);
  const profile = getNetworkMemberById(newUserId, {
    id: newUserId,
    fullName,
    email,
    role: 'STUDENT',
  });

  res.status(201).json({
    user: { id: newUserId, fullName, email, role: 'STUDENT' },
    profile,
    unreadNotifications: 0,
  });
});

router.post('/login', authRateLimit, (req, res) => {
  const email = sanitizeString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = db
    .prepare('SELECT id, full_name, email, password_hash, role, is_active FROM users WHERE email = ?')
    .get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        role: 'STUDENT' | 'ADMIN';
        is_active: number;
      }
    | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.is_active !== 1) {
    res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    return;
  }

  createSession(res, user.id);

  const authUser = {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
  };
  const profile = getNetworkMemberById(user.id, authUser);
  const unreadRow = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(user.id) as { cnt: number };

  res.json({
    user: authUser,
    profile,
    unreadNotifications: unreadRow.cnt,
  });
});

router.post('/logout', optionalAuth, (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  const user = req.user!;
  const profile = getNetworkMemberById(user.id, user);
  const unreadRow = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(user.id) as { cnt: number };

  res.json({
    user,
    profile,
    unreadNotifications: unreadRow.cnt,
  });
});

export default router;
