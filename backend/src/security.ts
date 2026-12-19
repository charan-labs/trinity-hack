import path from 'node:path';
import { IncomingMessage } from 'node:http';
import { redisIncrWithExpire } from './redis.js';

// ============================================================================
// Configurable Rate Limiting & Exponential Backoff
// ============================================================================

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const RATE_LIMIT_CONFIG = {
  authWindowMs: envInt('RATE_LIMIT_AUTH_WINDOW_MS', 15 * 60 * 1000),
  authIpMax: envInt('RATE_LIMIT_AUTH_IP_MAX', 20),
  authBackoffFreeAttempts: envInt('AUTH_BACKOFF_FREE_ATTEMPTS', 3),
  authBackoffBaseMs: envInt('AUTH_BACKOFF_BASE_MS', 2000),
  authBackoffMaxMs: envInt('AUTH_BACKOFF_MAX_MS', 5 * 60 * 1000),
  publicWindowMs: envInt('RATE_LIMIT_PUBLIC_WINDOW_MS', 60 * 1000),
  publicMax: envInt('RATE_LIMIT_PUBLIC_MAX', 2400),
  authedWindowMs: envInt('RATE_LIMIT_AUTHED_WINDOW_MS', 60 * 1000),
  authedMax: envInt('RATE_LIMIT_AUTHED_MAX', 3000),
};

interface RateBucket {
  count: number;
  resetAt: number;
}

interface BackoffRecord {
  failures: number;
  nextAllowedAt: number;
  lastFailureAt: number;
}

const MAX_RATE_BUCKETS = 25000;
const rateBuckets = new Map<string, RateBucket>();
const authBackoffs = new Map<string, BackoffRecord>();

// Periodically prune expired buckets to keep memory bounded
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) {
    if (now >= bucket.resetAt) rateBuckets.delete(key);
  }
  for (const [key, rec] of authBackoffs) {
    if (now - rec.lastFailureAt > RATE_LIMIT_CONFIG.authWindowMs * 2) {
      authBackoffs.delete(key);
    }
  }
}, 60 * 1000).unref();

export function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const existing = rateBuckets.get(bucketKey);

  if (!existing || now >= existing.resetAt) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS && !rateBuckets.has(bucketKey)) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey !== undefined) rateBuckets.delete(oldestKey);
    }
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: 0,
  };
}

export async function checkDistributedRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const ttlSec = Math.max(1, Math.ceil(windowMs / 1000));
  const redisCount = await redisIncrWithExpire(`rl:${bucketKey}`, ttlSec);
  if (redisCount !== null) {
    if (redisCount > maxRequests) {
      return {
        allowed: false,
        limit: maxRequests,
        remaining: 0,
        retryAfterSec: ttlSec,
      };
    }
    return {
      allowed: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - redisCount),
      retryAfterSec: 0,
    };
  }
  return checkRateLimit(bucketKey, maxRequests, windowMs);
}

export function checkAuthBackoff(ip: string, accountKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const keys = [`ip:${ip}`, accountKey ? `acct:${accountKey.toLowerCase()}` : ''].filter(Boolean);
  let maxWaitMs = 0;

  for (const key of keys) {
    const rec = authBackoffs.get(key);
    if (rec && rec.nextAllowedAt > now) {
      maxWaitMs = Math.max(maxWaitMs, rec.nextAllowedAt - now);
    }
  }

  if (maxWaitMs > 0) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(maxWaitMs / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordAuthFailure(ip: string, accountKey: string): void {
  const now = Date.now();
  const keys = [`ip:${ip}`, accountKey ? `acct:${accountKey.toLowerCase()}` : ''].filter(Boolean);

  for (const key of keys) {
    const prev = authBackoffs.get(key);
    const withinWindow = prev && now - prev.lastFailureAt <= RATE_LIMIT_CONFIG.authWindowMs;
    const failures = withinWindow ? prev.failures + 1 : 1;
    let nextAllowedAt = now;

    if (failures > RATE_LIMIT_CONFIG.authBackoffFreeAttempts) {
      const exponent = failures - RATE_LIMIT_CONFIG.authBackoffFreeAttempts - 1;
      const delayMs = Math.min(
        RATE_LIMIT_CONFIG.authBackoffMaxMs,
        RATE_LIMIT_CONFIG.authBackoffBaseMs * 2 ** exponent
      );
      nextAllowedAt = now + delayMs;
    }

    authBackoffs.set(key, { failures, nextAllowedAt, lastFailureAt: now });
  }
}

export function clearAuthFailures(ip: string, accountKey: string): void {
  authBackoffs.delete(`ip:${ip}`);
  if (accountKey) authBackoffs.delete(`acct:${accountKey.toLowerCase()}`);
}

// ============================================================================
// Strict Schema Input Validation & Safe Errors
// ============================================================================

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^\d{10}$/;

export function requireString(
  val: unknown,
  field: string,
  opts: { min?: number; max: number; pattern?: RegExp; patternMsg?: string }
): string {
  if (typeof val !== 'string') {
    throw new HttpError(400, `${field} must be a valid string.`);
  }
  const trimmed = val.trim();
  const min = opts.min ?? 1;
  if (trimmed.length < min || trimmed.length > opts.max) {
    throw new HttpError(400, `${field} must be between ${min} and ${opts.max} characters.`);
  }
  if (opts.pattern && !opts.pattern.test(trimmed)) {
    throw new HttpError(400, opts.patternMsg || `${field} has an invalid format.`);
  }
  return trimmed;
}

export function optionalString(
  val: unknown,
  field: string,
  opts: { max: number; pattern?: RegExp; patternMsg?: string }
): string {
  if (val === undefined || val === null || val === '') return '';
  if (typeof val !== 'string') {
    throw new HttpError(400, `${field} must be a valid string.`);
  }
  const trimmed = val.trim();
  if (trimmed.length > opts.max) {
    throw new HttpError(400, `${field} must be at most ${opts.max} characters.`);
  }
  if (trimmed && opts.pattern && !opts.pattern.test(trimmed)) {
    throw new HttpError(400, opts.patternMsg || `${field} has an invalid format.`);
  }
  return trimmed;
}

export function requireEmail(val: unknown, field = 'Email'): string {
  return requireString(val, field, {
    min: 5,
    max: 254,
    pattern: EMAIL_RE,
    patternMsg: `${field} must be a valid email address.`,
  }).toLowerCase();
}

export function requireMobile(val: unknown, field = 'Mobile number'): string {
  if (typeof val !== 'string') {
    throw new HttpError(400, `${field} must be a 10-digit number.`);
  }
  const digits = val.replace(/\s+/g, '').replace(/^\+91/, '');
  if (!MOBILE_RE.test(digits)) {
    throw new HttpError(400, `${field} must be a valid 10-digit number.`);
  }
  return digits;
}

export function optionalMobile(val: unknown, field = 'Mobile number'): string {
  if (val === undefined || val === null || val === '') return '';
  return requireMobile(val, field);
}

export function requirePassword(val: unknown, field = 'Password'): string {
  if (typeof val !== 'string') {
    throw new HttpError(400, `${field} must be a string.`);
  }
  if (val.length < 8 || val.length > 128) {
    throw new HttpError(400, `${field} must be between 8 and 128 characters.`);
  }
  return val;
}

export function optionalHttpUrl(val: unknown, field = 'URL'): string {
  const s = optionalString(val, field, { max: 500 });
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new HttpError(400, `${field} must use http:// or https://.`);
    }
    return s;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, `${field} must be a valid URL.`);
  }
}

// ============================================================================
// File Upload Content (Magic-Byte) & Path Safety Validation
// ============================================================================

const PDF_MIME_SET = new Set(['application/pdf', 'application/octet-stream']);
const PPTX_MIME_SET = new Set([
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

export function sanitizeDownloadFilename(rawName: string, fallback: string): string {
  const base = path.basename(rawName || '').replace(/[\r\n"\\/<>:|?*\x00-\x1f]/g, '_').trim();
  return base ? base.slice(0, 180) : fallback;
}

export function validateUploadedFile(
  rawFilename: unknown,
  rawDataUrl: unknown,
  kind: 'pdf' | 'pptx',
  maxBytes: number
): { filename: string; dataUrl: string; size: number } {
  if (typeof rawFilename !== 'string' || typeof rawDataUrl !== 'string') {
    throw new HttpError(400, `Invalid ${kind.toUpperCase()} upload payload.`);
  }

  if (rawFilename.includes('..') || rawFilename.includes('/') || rawFilename.includes('\\') || rawFilename.includes('\0')) {
    throw new HttpError(400, 'Invalid filename.');
  }

  const filename = sanitizeDownloadFilename(rawFilename, `upload.${kind}`);
  if (!filename.toLowerCase().endsWith(`.${kind}`)) {
    throw new HttpError(400, `Only .${kind} files are allowed.`);
  }

  const match = /^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/.exec(rawDataUrl.trim());
  if (!match) {
    throw new HttpError(400, `Invalid ${kind.toUpperCase()} file encoding.`);
  }

  const mime = match[1].toLowerCase();
  const base64Body = match[2];
  const allowedMimes = kind === 'pdf' ? PDF_MIME_SET : PPTX_MIME_SET;
  if (!allowedMimes.has(mime)) {
    throw new HttpError(400, `Unsupported MIME type for .${kind} upload.`);
  }

  const buf = Buffer.from(base64Body, 'base64');
  if (buf.length === 0) {
    throw new HttpError(400, `Uploaded .${kind} file is empty.`);
  }
  if (buf.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new HttpError(400, `${kind.toUpperCase()} file must be ${maxMb} MB or smaller.`);
  }

  if (kind === 'pdf') {
    // Validate PDF magic header "%PDF-"
    if (buf.length < 5 || buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new HttpError(400, 'File content is not a valid PDF document.');
    }
  } else {
    // Validate ZIP magic header (PK\x03\x04) and OOXML structure markers
    const isZipHeader =
      buf.length >= 4 &&
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      (buf[2] === 0x03 || buf[2] === 0x05) &&
      (buf[3] === 0x04 || buf[3] === 0x06);
    if (!isZipHeader || (!buf.includes(Buffer.from('ppt/')) && !buf.includes(Buffer.from('[Content_Types].xml')))) {
      throw new HttpError(400, 'File content is not a valid PowerPoint (.pptx) archive.');
    }
  }

  return {
    filename,
    dataUrl: rawDataUrl.trim(),
    size: buf.length,
  };
}
