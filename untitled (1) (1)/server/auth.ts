import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hasConfiguredEnvPasscode(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function hasClaimedAdmin(): boolean {
  const row = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
  return row.c > 0;
}

export function needsAdminSetup(): boolean {
  return !hasConfiguredEnvPasscode() && !hasClaimedAdmin();
}

export interface AdminTokenPayload {
  userId: number;
  email: string;
  name: string;
  role: 'admin';
  exp: number;
}

export function issueAdminToken(payload: Omit<AdminTokenPayload, 'exp'>): string {
  const fullPayload: AdminTokenPayload = {
    ...payload,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  if (!timingSafeStringMatch(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp || parsed.role !== 'admin') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function claimFirstAdmin(name: string, email: string, password: string) {
  if (!needsAdminSetup()) {
    return { ok: false as const, error: 'Administrator account is already configured.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  if (!cleanEmail.includes('@') || cleanName.length < 2 || password.length < 8) {
    return {
      ok: false as const,
      error: 'Provide a valid name, email address, and password of at least 8 characters.',
    };
  }
  const passwordHash = hashPassword(password);
  const result = db
    .prepare("INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, 'admin', ?)")
    .run(cleanEmail, cleanName, passwordHash);

  const userId = Number(result.lastInsertRowid);
  const token = issueAdminToken({ userId, email: cleanEmail, name: cleanName, role: 'admin' });
  return {
    ok: true as const,
    token,
    user: { id: userId, email: cleanEmail, name: cleanName, role: 'admin' as const },
  };
}

export function authenticateAdmin(email: string, password: string) {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const cleanEmail = (email || 'admin@campusconnect.edu').trim().toLowerCase();

  if (envPasscode && envPasscode.length > 0) {
    if (timingSafeStringMatch(password, envPasscode)) {
      const token = issueAdminToken({
        userId: 0,
        email: cleanEmail,
        name: 'Institutional Administrator',
        role: 'admin',
      });
      return {
        ok: true as const,
        token,
        user: {
          id: 0,
          email: cleanEmail,
          name: 'Institutional Administrator',
          role: 'admin' as const,
        },
      };
    }
    return { ok: false as const, error: 'Invalid administrator credentials.' };
  }

  const user = db
    .prepare("SELECT id, email, name, role, password_hash FROM users WHERE email = ? AND role = 'admin'")
    .get(cleanEmail) as
    | { id: number; email: string; name: string; role: 'admin'; password_hash: string }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    return { ok: false as const, error: 'Invalid email or password.' };
  }

  const token = issueAdminToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: 'admin',
  });

  return {
    ok: true as const,
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }
  req.admin = payload;
  next();
}
