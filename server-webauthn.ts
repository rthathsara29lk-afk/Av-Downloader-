import crypto from 'crypto';

export interface StoredPasskey {
  id: string;
  username: string;
  publicKeySpki: string; // base64url SPKI DER bytes
  alg: number;
  counter: number;
  label: string;
  createdAt: string;
}

export function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padding), 'base64');
}

export function parseClientData(clientDataB64: string): {
  type?: string;
  challenge?: string;
  origin?: string;
  raw: Buffer;
} | null {
  try {
    const raw = decodeBase64Url(clientDataB64);
    const parsed = JSON.parse(raw.toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      type: typeof parsed.type === 'string' ? parsed.type : undefined,
      challenge: typeof parsed.challenge === 'string' ? parsed.challenge : undefined,
      origin: typeof parsed.origin === 'string' ? parsed.origin : undefined,
      raw,
    };
  } catch {
    return null;
  }
}

export function isOriginAllowed(origin: string | undefined, expectedHost: string): boolean {
  if (!origin || !expectedHost) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const originHost = parsed.host.toLowerCase();
    const expected = expectedHost.toLowerCase();
    return originHost === expected || parsed.hostname.toLowerCase() === expected.split(':')[0];
  } catch {
    return false;
  }
}

export function verifyAuthenticatorData(
  authData: Buffer,
  expectedRpId: string
): { ok: true; counter: number } | { ok: false; error: string } {
  if (authData.length < 37) {
    return { ok: false, error: 'Authenticator response was incomplete.' };
  }
  const rpIdHash = authData.subarray(0, 32);
  const expectedHash = crypto.createHash('sha256').update(expectedRpId.toLowerCase()).digest();
  if (!crypto.timingSafeEqual(rpIdHash, expectedHash)) {
    return { ok: false, error: 'Fingerprint response does not match this app domain.' };
  }
  const flags = authData[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userPresent || !userVerified) {
    return { ok: false, error: 'Biometric fingerprint verification was not confirmed.' };
  }
  const counter = authData.readUInt32BE(33);
  return { ok: true, counter };
}

export function verifyPasskeySignature(
  publicKeySpkiB64: string,
  authenticatorData: Buffer,
  clientDataRaw: Buffer,
  signature: Buffer
): boolean {
  try {
    const spkiDer = decodeBase64Url(publicKeySpkiB64);
    const keyObject = crypto.createPublicKey({
      key: spkiDer,
      format: 'der',
      type: 'spki',
    });
    const clientDataHash = crypto.createHash('sha256').update(clientDataRaw).digest();
    const signedData = Buffer.concat([authenticatorData, clientDataHash]);
    return crypto.verify('sha256', signedData, keyObject, signature);
  } catch {
    return false;
  }
}
