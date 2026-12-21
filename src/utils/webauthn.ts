export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(base64url: string): Uint8Array {
  const normalized = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padding);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function isPlatformFingerprintAvailable(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    typeof PublicKeyCredential === 'undefined' ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export function getFriendlyWebAuthnError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: string }).name);
    if (name === 'NotAllowedError') {
      return 'Fingerprint scan was cancelled or blocked by this browser view. Open the app directly in a secure browser tab if needed.';
    }
    if (name === 'SecurityError') {
      return 'Fingerprint sign-in requires a secure HTTPS or localhost window outside a restricted frame.';
    }
    if (name === 'InvalidStateError') {
      return 'This device fingerprint is already registered for AV DOWNLOADER.';
    }
    if (name === 'NotSupportedError') {
      return 'This device or browser does not support platform fingerprint passkeys.';
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Could not complete fingerprint verification. You can sign in with your password instead.';
}
