import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  isOriginAllowed,
  verifyAuthenticatorData,
  verifyPasskeySignature,
} from './server-webauthn.ts';

function buildAuthData(rpId: string, flags: number, counter: number): Buffer {
  const hash = crypto.createHash('sha256').update(rpId.toLowerCase()).digest();
  const tail = Buffer.alloc(5);
  tail[0] = flags;
  tail.writeUInt32BE(counter, 1);
  return Buffer.concat([hash, tail]);
}

test('isOriginAllowed matches exact host and rejects mismatched origins', () => {
  assert.equal(isOriginAllowed('https://example.com', 'example.com'), true);
  assert.equal(isOriginAllowed('http://localhost:3000', 'localhost:3000'), true);
  assert.equal(isOriginAllowed('https://evil.example', 'example.com'), false);
  assert.equal(isOriginAllowed('javascript:alert(1)', 'example.com'), false);
});

test('verifyAuthenticatorData requires matching rpId, UP, and UV bits', () => {
  const valid = buildAuthData('localhost', 0x05, 7);
  assert.deepEqual(verifyAuthenticatorData(valid, 'localhost'), { ok: true, counter: 7 });

  const noUv = buildAuthData('localhost', 0x01, 7);
  assert.equal(verifyAuthenticatorData(noUv, 'localhost').ok, false);

  const wrongRp = buildAuthData('other.example', 0x05, 7);
  assert.equal(verifyAuthenticatorData(wrongRp, 'localhost').ok, false);
});

test('verifyPasskeySignature accepts valid ES256 signature and rejects tampered data', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const spkiB64 = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
  const authData = buildAuthData('localhost', 0x05, 1);
  const clientDataRaw = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: 'abc' }));
  const clientDataHash = crypto.createHash('sha256').update(clientDataRaw).digest();
  const signature = crypto.sign('sha256', Buffer.concat([authData, clientDataHash]), privateKey);

  assert.equal(verifyPasskeySignature(spkiB64, authData, clientDataRaw, signature), true);
  assert.equal(
    verifyPasskeySignature(spkiB64, buildAuthData('localhost', 0x05, 2), clientDataRaw, signature),
    false
  );
});
