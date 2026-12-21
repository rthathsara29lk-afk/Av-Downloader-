import assert from 'node:assert/strict';
import test from 'node:test';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  getFriendlyWebAuthnError,
} from './webauthn.ts';

test('bytesToBase64Url and base64UrlToBytes round-trip arbitrary bytes cleanly', () => {
  const sample = new Uint8Array([0, 1, 2, 62, 63, 128, 250, 254, 255]);
  const encoded = bytesToBase64Url(sample);
  assert.equal(/[+/=]/.test(encoded), false);
  const decoded = base64UrlToBytes(encoded);
  assert.deepEqual(Array.from(decoded), Array.from(sample));
});

test('getFriendlyWebAuthnError translates common browser errors into plain messages', () => {
  assert.match(getFriendlyWebAuthnError({ name: 'NotAllowedError' }), /cancelled/i);
  assert.match(getFriendlyWebAuthnError({ name: 'SecurityError' }), /HTTPS|localhost/i);
  assert.match(getFriendlyWebAuthnError({ name: 'InvalidStateError' }), /already registered/i);
  assert.match(getFriendlyWebAuthnError(new Error('Custom failure')), /Custom failure/);
});
