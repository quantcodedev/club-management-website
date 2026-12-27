import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import db from '../config/db.ts';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const SESSION_COOKIE_NAME = 'l33t_session';
const SESSION_TTL_HOURS = 24 * 7;

// In-memory random secret fallback if SESSION_SECRET env var is unset
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function hashToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET || EPHEMERAL_FALLBACK_SECRET;
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIndex + 1).trim());
    }
  }
  return undefined;
}

export function resolveUserFromToken(rawToken: string | undefined): AuthUser | undefined {
  if (typeof rawToken !== 'string' || !rawToken) return undefined;

  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.role, u.is_active, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: number;
        full_name: string;
        email: string;
        role: 'STUDENT' | 'ADMIN';
        is_active: number;
        expires_at: string;
      }
    | undefined;

  if (!row) return undefined;

  if (new Date(row.expires_at).getTime() <= Date.now() || row.is_active !== 1) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return undefined;
  }

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
  };
}

export function resolveUserFromCookieHeader(cookieHeader: string | undefined): AuthUser | undefined {
  return resolveUserFromToken(parseCookieValue(cookieHeader, SESSION_COOKIE_NAME));
}

export function createSession(res: Response, userId: number): void {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    userId,
    tokenHash,
    expiresAt
  );

  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: SESSION_TTL_HOURS * 60 * 60 * 1000,
    path: '/',
  });
}

export function destroySession(req: Request, res: Response): void {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof rawToken === 'string' && rawToken.length > 0) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export function resolveSessionUser(req: Request): AuthUser | undefined {
  return resolveUserFromToken(req.cookies?.[SESSION_COOKIE_NAME]);
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  req.user = resolveSessionUser(req);
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  req.user = user;
  next();
}

// Lightweight rate limiter for authentication routes
const authAttempts = new Map<string, { count: number; resetAt: number }>();

export function authRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const record = authAttempts.get(ip);

  if (!record || record.resetAt < now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }

  if (record.count >= 30) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
    return;
  }

  record.count += 1;
  next();
}
