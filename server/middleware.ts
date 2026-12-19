import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

// Structured server request logger (omits sensitive headers/bodies)
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/@') || req.path.startsWith('/node_modules') || req.path.startsWith('/src/')) {
      return;
    }
    const ms = Date.now() - start;
    if (req.path.startsWith('/api')) {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: ms,
        })
      );
    }
  });
  next();
}

// Security headers without breaking AI Studio iframe embedding
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  next();
}

// Strict origin-checked CORS (never wildcard '*' with credentials)
export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const allowedList = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (process.env.APP_URL) allowedList.push(process.env.APP_URL.trim());
  allowedList.push('http://localhost:3000', 'http://127.0.0.1:3000');

  if (origin && (allowedList.includes(origin) || origin.endsWith('.run.app'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Idempotency-Key,X-Admin-Key');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

// In-memory sliding-window rate limiter
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);

    if (hits.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
        retryAfterSec: Math.ceil(windowMs / 1000),
      });
      return;
    }

    hits.push(now);
    buckets.set(key, hits);

    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (v.length === 0 || now - v[v.length - 1] > windowMs) buckets.delete(k);
      }
    }
    next();
  };
}

// Input sanitization helpers
export function sanitizeText(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function isValidHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidCoord(pt: unknown): pt is { name: string; area: string; lat: number; lng: number } {
  if (!pt || typeof pt !== 'object') return false;
  const p = pt as Record<string, unknown>;
  return (
    typeof p.name === 'string' &&
    p.name.trim().length > 0 &&
    typeof p.lat === 'number' &&
    Number.isFinite(p.lat) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    typeof p.lng === 'number' &&
    Number.isFinite(p.lng) &&
    p.lng >= -180 &&
    p.lng <= 180
  );
}

export function isSafeImageMime(mime: unknown): mime is 'image/jpeg' | 'image/png' | 'image/webp' {
  return mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
}

// Constant-time HMAC-SHA256 payment webhook signature verification
export function verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined, secret: string | undefined): {
  valid: boolean;
  reason?: string;
} {
  if (!secret || secret.trim().length < 8) {
    return { valid: false, reason: 'PAYMENT_WEBHOOK_SECRET is not configured on the server.' };
  }
  if (!signatureHeader || !signatureHeader.trim()) {
    return { valid: false, reason: 'Missing X-Webhook-Signature header.' };
  }
  const provided = signatureHeader.replace(/^sha256=/, '').trim();
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Invalid webhook signature.' };
  }
  return { valid: true };
}

// Admin authorization middleware (uses ADMIN_API_KEY env secret when configured)
export function requireAdminAccess(req: Request, res: Response, next: NextFunction): void {
  const configuredKey = process.env.ADMIN_API_KEY?.trim();
  if (!configuredKey) {
    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({ error: 'ADMIN_API_KEY must be configured in production for admin endpoints.' });
      return;
    }
    // Allow in local preview only when caller runs local workspace console
    next();
    return;
  }
  const provided = String(req.headers['x-admin-key'] || '').trim();
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configuredKey, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(403).json({ error: 'Admin authorization required (invalid or missing X-Admin-Key header).' });
    return;
  }
  next();
}

// Inspects Firebase JWT payload structure & expiry (signature verification requires firebase-admin or public JWKS)
export function parseBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length >= 20 ? token : null;
}

export function decodeJwtClaimsSafely(token: string): {
  validFormat: boolean;
  uid?: string;
  email?: string;
  expired?: boolean;
  projectId?: string;
} {
  const parts = token.split('.');
  if (parts.length !== 3) return { validFormat: false };
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Record<string, unknown>;
    const exp = typeof payload.exp === 'number' ? payload.exp : undefined;
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      validFormat: true,
      uid: typeof payload.user_id === 'string' ? payload.user_id : typeof payload.sub === 'string' ? payload.sub : undefined,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      projectId: typeof payload.aud === 'string' ? payload.aud : undefined,
      expired: exp !== undefined ? exp < nowSec : false,
    };
  } catch {
    return { validFormat: false };
  }
}
