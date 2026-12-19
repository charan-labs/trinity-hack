import crypto from 'node:crypto';

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(process.env.TURSO_TOKEN || process.env.TURSO_URL || 'trinity-hack-2026-secret')
    .digest('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface SessionClaims {
  sub: number;
  email: string;
  role: string;
  exp: number;
}

function scryptAsync(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)).toString('hex');
  return `${salt}:${derived}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = await scryptAsync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signSessionToken(payload: Omit<SessionClaims, 'exp'>): string {
  const data: SessionClaims = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionClaims | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionClaims;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function generateUserSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

function deriveUserDashboardKey(userSalt: string): Buffer {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`dashboard-url:${userSalt}`)
    .digest();
}

export interface DashboardUrlIdentity {
  sub: number;
  role: string;
  email: string;
  teamId?: string;
}

export function encryptDashboardToken(
  identity: DashboardUrlIdentity,
  userSalt: string
): string {
  if (!userSalt) {
    throw new Error('User salt is required to encrypt dashboard URL.');
  }
  const key = deriveUserDashboardKey(userSalt);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify({
    sub: identity.sub,
    role: identity.role,
    email: identity.email.toLowerCase(),
    teamId: identity.teamId || '',
    n: crypto.randomBytes(8).toString('hex'),
  });
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64url');
}

export function verifyDashboardToken(
  token: string,
  expectedIdentity: DashboardUrlIdentity,
  userSalt: string
): boolean {
  if (!token || !userSalt) return false;
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return false;
    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);

    const key = deriveUserDashboardKey(userSalt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted) as {
      sub?: number;
      role?: string;
      email?: string;
      teamId?: string;
    };

    return (
      parsed.sub === expectedIdentity.sub &&
      parsed.role === expectedIdentity.role &&
      String(parsed.email || '').toLowerCase() === expectedIdentity.email.toLowerCase() &&
      String(parsed.teamId || '') === String(expectedIdentity.teamId || '')
    );
  } catch {
    return false;
  }
}

export interface UtmTrackingPayload {
  targetPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm?: string;
  utmContent?: string;
  nonce: string;
  iat: number;
  exp?: number;
}

function deriveUtmKey(linkSaltHex: string): Buffer {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`utm-aes256gcm:${linkSaltHex}`)
    .digest();
}

export function encryptUtmTrackingToken(input: {
  targetPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm?: string;
  utmContent?: string;
  expiresInDays?: number;
}): string {
  const linkSalt = crypto.randomBytes(8);
  const iv = crypto.randomBytes(12);
  const key = deriveUtmKey(linkSalt.toString('hex'));

  const now = Date.now();
  const payload: UtmTrackingPayload = {
    targetPage: input.targetPage.trim() || 'home',
    utmSource: input.utmSource.trim(),
    utmMedium: input.utmMedium.trim(),
    utmCampaign: input.utmCampaign.trim(),
    ...(input.utmTerm?.trim() ? { utmTerm: input.utmTerm.trim() } : {}),
    ...(input.utmContent?.trim() ? { utmContent: input.utmContent.trim() } : {}),
    nonce: crypto.randomBytes(6).toString('hex'),
    iat: now,
    ...(input.expiresInDays && input.expiresInDays > 0
      ? { exp: now + input.expiresInDays * 24 * 60 * 60 * 1000 }
      : {}),
  };

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  // Format: salt(8B) + iv(12B) + authTag(16B) + ciphertext
  return Buffer.concat([linkSalt, iv, authTag, ciphertext]).toString('base64url');
}

export function decryptUtmTrackingToken(token: string): UtmTrackingPayload | null {
  if (!token) return null;
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 37) return null; // 8 + 12 + 16 + >=1
    const linkSalt = raw.subarray(0, 8);
    const iv = raw.subarray(8, 20);
    const authTag = raw.subarray(20, 36);
    const ciphertext = raw.subarray(36);

    const key = deriveUtmKey(linkSalt.toString('hex'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted) as UtmTrackingPayload;
    if (parsed.exp && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
