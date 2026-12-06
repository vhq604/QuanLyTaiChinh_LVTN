import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const JWT_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface UserEntitlement {
  is_pro: boolean;
  plan_code: 'free' | 'pro_monthly' | 'pro_yearly';
  plan_label: string;
  source: 'free' | 'paid' | 'ad_pass';
  subscription_expires_at: string | null;
  ad_pass_expires_at: string | null;
  ad_watch_count: number;
  max_wallets: number | null;
  max_budgets: number | null;
}

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  payday_day: number;
  entitlement: UserEntitlement;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function getUserEntitlement(userId: number): UserEntitlement {
  const row = db
    .prepare(
      `SELECT subscription_tier, subscription_expires_at, ad_pass_expires_at, ad_watch_count
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | {
        subscription_tier: 'free' | 'pro_monthly' | 'pro_yearly';
        subscription_expires_at: string | null;
        ad_pass_expires_at: string | null;
        ad_watch_count: number;
      }
    | undefined;

  if (!row) {
    return {
      is_pro: false,
      plan_code: 'free',
      plan_label: 'Gói Cơ bản (Miễn phí)',
      source: 'free',
      subscription_expires_at: null,
      ad_pass_expires_at: null,
      ad_watch_count: 0,
      max_wallets: 3,
      max_budgets: 6,
    };
  }

  const nowMs = Date.now();
  const subExpMs = row.subscription_expires_at ? Date.parse(row.subscription_expires_at) : 0;
  const adExpMs = row.ad_pass_expires_at ? Date.parse(row.ad_pass_expires_at) : 0;

  const paidActive = row.subscription_tier !== 'free' && Number.isFinite(subExpMs) && subExpMs > nowMs;
  const adPassActive = Number.isFinite(adExpMs) && adExpMs > nowMs;
  const isPro = paidActive || adPassActive;

  let planLabel = 'Gói Cơ bản (Miễn phí)';
  let source: UserEntitlement['source'] = 'free';
  if (paidActive) {
    source = 'paid';
    planLabel = row.subscription_tier === 'pro_yearly' ? 'Gói Pro Năm' : 'Gói Pro Tháng';
  } else if (adPassActive) {
    source = 'ad_pass';
    planLabel = 'Dùng thử Pro 24h (Quảng cáo)';
  }

  return {
    is_pro: isPro,
    plan_code: paidActive ? row.subscription_tier : 'free',
    plan_label: planLabel,
    source,
    subscription_expires_at: paidActive ? row.subscription_expires_at : null,
    ad_pass_expires_at: adPassActive ? row.ad_pass_expires_at : null,
    ad_watch_count: row.ad_watch_count ?? 0,
    max_wallets: isPro ? null : 3,
    max_budgets: isPro ? null : 6,
  };
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signToken(userId: number, email: string): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: userId,
      email,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const data = `${header}.${payload}`;
  const sig = base64UrlEncode(crypto.createHmac('sha256', JWT_SECRET).update(data).digest());
  return `${data}.${sig}`;
}

export function verifyToken(token: string): { sub: number; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const data = `${header}.${payload}`;
  const expectedSig = base64UrlEncode(crypto.createHmac('sha256', JWT_SECRET).update(data).digest());
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as { sub?: number; email?: string; exp?: number };
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { sub: parsed.sub, email: parsed.email || '' };
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
    return;
  }
  const user = db
    .prepare(`SELECT id, full_name, email, avatar_url, COALESCE(payday_day, 1) as payday_day FROM users WHERE id = ?`)
    .get(decoded.sub) as
    | { id: number; full_name: string; email: string; avatar_url: string | null; payday_day: number }
    | undefined;
  if (!user) {
    res.status(401).json({ error: 'Tài khoản không tồn tại.' });
    return;
  }
  req.user = {
    ...user,
    entitlement: getUserEntitlement(user.id),
  };
  next();
}
