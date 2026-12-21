import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Fingerprint, Loader2, Trash2, X } from 'lucide-react';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  getFriendlyWebAuthnError,
  isPlatformFingerprintAvailable,
} from '../utils/webauthn';

interface FingerprintModalProps {
  open: boolean;
  authToken: string;
  onClose: () => void;
  onAuthExpired: () => void;
}

interface PasskeySummary {
  id: string;
  label: string;
  createdAt: string;
}

export function FingerprintModal({
  open,
  authToken,
  onClose,
  onAuthExpired,
}: FingerprintModalProps) {
  const [credentials, setCredentials] = useState<PasskeySummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadCredentials = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/auth/webauthn/credentials', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { credentials?: PasskeySummary[] };
      setCredentials(Array.isArray(data.credentials) ? data.credentials : []);
    } catch {
      // Ignore transient offline errors
    } finally {
      setLoadingList(false);
    }
  }, [authToken, onAuthExpired]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setStatusMsg('');
    isPlatformFingerprintAvailable().then(setSupported);
    loadCredentials();
  }, [open, loadCredentials]);

  if (!open) return null;

  async function handleRegisterFingerprint() {
    setError('');
    setStatusMsg('');

    if (typeof PublicKeyCredential === 'undefined' || !navigator.credentials) {
      setError('This browser does not support fingerprint passkeys.');
      return;
    }

    setBusy(true);
    try {
      const optRes = await fetch('/api/auth/webauthn/register/options', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (optRes.status === 401) {
        onAuthExpired();
        return;
      }
      const opts = (await optRes.json()) as {
        challengeId?: string;
        challenge?: string;
        rpId?: string;
        rpName?: string;
        userId?: string;
        username?: string;
        excludeIds?: string[];
        error?: string;
      };
      if (!optRes.ok || !opts.challengeId || !opts.challenge || !opts.userId) {
        setError(opts.error || 'Could not start fingerprint setup.');
        return;
      }

      const credential = (await navigator.credentials.create({
        publicKey: {
          challenge: base64UrlToBytes(opts.challenge) as BufferSource,
          rp: {
            id: opts.rpId,
            name: opts.rpName || 'AV DOWNLOADER',
          },
          user: {
            id: base64UrlToBytes(opts.userId) as BufferSource,
            name: opts.username || 'Avoxx23',
            displayName: opts.username || 'Avoxx23',
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred',
          },
          excludeCredentials: (opts.excludeIds || []).map((id) => ({
            type: 'public-key',
            id: base64UrlToBytes(id) as BufferSource,
          })),
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!credential) {
        setError('Fingerprint setup was cancelled.');
        return;
      }

      const response = credential.response as AuthenticatorAttestationResponse;
      const spkiBuffer =
        typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
      if (!spkiBuffer) {
        setError(
          'Your browser did not expose the passkey public key. Try Chrome, Safari, or Edge on your phone or laptop.'
        );
        return;
      }

      const verifyRes = await fetch('/api/auth/webauthn/register/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          challengeId: opts.challengeId,
          credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
          clientDataJSON: bytesToBase64Url(new Uint8Array(response.clientDataJSON)),
          publicKeySpki: bytesToBase64Url(new Uint8Array(spkiBuffer)),
          alg:
            typeof response.getPublicKeyAlgorithm === 'function'
              ? response.getPublicKeyAlgorithm()
              : -7,
          label: label.trim() || 'My Device Fingerprint',
        }),
      });

      const verifyData = (await verifyRes.json()) as { ok?: boolean; error?: string };
      if (!verifyRes.ok) {
        setError(verifyData.error || 'Could not verify registered fingerprint.');
        return;
      }

      setLabel('');
      setStatusMsg('Fingerprint enabled! Next time, tap "Sign in with Fingerprint" on the login page.');
      await loadCredentials();
    } catch (err) {
      setError(getFriendlyWebAuthnError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setError('');
    setStatusMsg('');
    try {
      const res = await fetch(`/api/auth/webauthn/credentials/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) {
        setError('Could not remove fingerprint right now.');
        return;
      }
      setStatusMsg('Fingerprint removed from this account.');
      await loadCredentials();
    } catch {
      setError('Unable to reach server.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fingerprint-modal-title"
    >
      <div className="neon-ring-border neon-card-glow w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0D111C]">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 via-violet-500/20 to-pink-500/25 text-cyan-600 dark:text-cyan-300">
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="fingerprint-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                Fingerprint Sign-In
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use Touch ID, Face ID, Android Fingerprint, or Windows Hello
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fingerprint settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {supported === false && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/12 dark:text-amber-200">
              This device or embedded view did not detect a built-in biometric sensor. Password login
              always remains available.
            </div>
          )}

          <div>
            <label
              htmlFor="fp-device-label"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Device Label (optional)
            </label>
            <input
              id="fp-device-label"
              type="text"
              maxLength={48}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Avoxx Phone or Laptop"
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleRegisterFingerprint}
            className="neon-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Fingerprint className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? 'Waiting for Fingerprint...' : 'Enable Fingerprint on This Device'}
          </button>

          <div className="border-t border-slate-200/80 pt-4 dark:border-white/10">
            <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Registered Devices ({credentials.length})
            </h3>
            {loadingList ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Loading...</p>
            ) : credentials.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No fingerprints registered yet.
              </p>
            ) : (
              <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                {credentials.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Added {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Remove ${item.label}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/12 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
