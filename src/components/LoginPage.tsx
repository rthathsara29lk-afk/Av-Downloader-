import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { APP_ASSETS } from '../data/samples';
import { TELEGRAM_CONTACT_URL } from '../utils/media';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  getFriendlyWebAuthnError,
} from '../utils/webauthn';
import type { ThemeMode } from '../types/media';
import { FacebookLogo, TelegramLogo, TikTokLogo, YouTubeLogo } from './BrandLogos';
import { NeonBackground } from './NeonBackground';
import { ThemeToggle } from './ThemeToggle';

interface LoginPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, username: string) => void;
}

export function LoginPage({ theme, onToggleTheme, onAuthenticated }: LoginPageProps) {
  const [view, setView] = useState<'login' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // WebAuthn Fingerprint sign-in state
  const [fpBusy, setFpBusy] = useState(false);
  const [fpConfigured, setFpConfigured] = useState(false);

  // Forgot password state
  const [recoveryUsername, setRecoveryUsername] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/webauthn/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configuredCount?: number } | null) => {
        if (!cancelled && data && typeof data.configuredCount === 'number') {
          setFpConfigured(data.configuredCount > 0);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleFingerprintSignIn() {
    setError('');
    if (typeof PublicKeyCredential === 'undefined' || !navigator.credentials) {
      setError('This browser does not support fingerprint sign-in. Please use your password.');
      return;
    }

    setFpBusy(true);
    try {
      const optRes = await fetch('/api/auth/webauthn/login/options', {
        method: 'POST',
      });
      const opts = (await optRes.json()) as {
        challengeId?: string;
        challenge?: string;
        rpId?: string;
        allowCredentialIds?: string[];
        error?: string;
      };
      if (!optRes.ok || !opts.challengeId || !opts.challenge) {
        setError(opts.error || 'No fingerprint is registered yet. Sign in with password first.');
        return;
      }

      const assertion = (await navigator.credentials.get({
        publicKey: {
          challenge: base64UrlToBytes(opts.challenge) as BufferSource,
          rpId: opts.rpId,
          allowCredentials: (opts.allowCredentialIds || []).map((id) => ({
            type: 'public-key',
            id: base64UrlToBytes(id) as BufferSource,
          })),
          userVerification: 'required',
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!assertion) {
        setError('Fingerprint scan was cancelled.');
        return;
      }

      const response = assertion.response as AuthenticatorAssertionResponse;
      const verifyRes = await fetch('/api/auth/webauthn/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: opts.challengeId,
          credentialId: bytesToBase64Url(new Uint8Array(assertion.rawId)),
          clientDataJSON: bytesToBase64Url(new Uint8Array(response.clientDataJSON)),
          authenticatorData: bytesToBase64Url(new Uint8Array(response.authenticatorData)),
          signature: bytesToBase64Url(new Uint8Array(response.signature)),
        }),
      });
      const data = (await verifyRes.json()) as {
        token?: string;
        user?: { username: string };
        error?: string;
      };
      if (!verifyRes.ok || !data.token) {
        setError(data.error || 'Fingerprint verification failed.');
        return;
      }
      onAuthenticated(data.token, data.user?.username || 'Avoxx23');
    } catch (err) {
      setError(getFriendlyWebAuthnError(err));
    } finally {
      setFpBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Enter both your username and password to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = (await response.json()) as {
        token?: string;
        user?: { username: string };
        error?: string;
      };

      if (!response.ok || !data.token) {
        setError(data.error || 'Incorrect username or password.');
        return;
      }

      onAuthenticated(data.token, data.user?.username || username.trim());
    } catch {
      setError('Unable to reach the sign-in server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecoveryError('');
    setRecoveryMessage('');

    const trimmed = recoveryUsername.trim();
    if (!trimmed) {
      setRecoveryError('Please enter your username to request password help.');
      return;
    }

    setRecoveryLoading(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setRecoveryError(data.error || 'Could not submit recovery request.');
        return;
      }
      setRecoveryMessage(
        data.message ||
          'Please message Developer Avoxx on Telegram to verify your username and reset your password.'
      );
    } catch {
      setRecoveryError('Unable to reach the server. Use Contact Avoxx on Telegram directly.');
    } finally {
      setRecoveryLoading(false);
    }
  }

  function openForgotView() {
    setRecoveryUsername(username.trim());
    setRecoveryError('');
    setRecoveryMessage('');
    setView('forgot');
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#07090F] dark:text-slate-100 neon-aura-bg">
      <NeonBackground />
      {/* Ambient neon visual backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src={APP_ASSETS.loginBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-15 dark:opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50/80 via-slate-50/75 to-slate-50 dark:from-[#07090F]/70 dark:via-[#07090F]/65 dark:to-[#07090F]" />
      </div>

      {/* Top utility row */}
      <header className="relative z-10 flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <img
            src={APP_ASSETS.emblem}
            alt="AV DOWNLOADER emblem"
            referrerPolicy="no-referrer"
            className="h-10 w-10 rounded-xl object-cover shadow-md ring-1 ring-cyan-400/40"
          />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            AV DOWNLOADER
          </span>
        </div>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} size="sm" />
      </header>

      {/* Main split layout */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-5 py-8 sm:px-8 lg:py-12">
        <div className="grid w-full grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left hero presentation */}
          <section className="flex flex-col justify-center lg:col-span-7">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Developer: <span className="font-semibold text-slate-900 dark:text-white">Avoxx</span>
              <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
              Private Access Media Studio
            </p>

            <h1 className="mt-4 font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="neon-gradient-text">AV DOWNLOADER</span>
              <br />
              <span className="text-slate-900 dark:text-white">Play & Save Media</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Play online videos and prepare audio & video downloads from YouTube, Facebook, and
              TikTok in crisp MP4, MP3, and WAV quality — plus an audio-only song player with
              synced lyrics.
            </p>

            {/* Supported platform logos */}
            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm font-medium text-slate-700 dark:text-slate-200">
              <span className="inline-flex items-center gap-2.5">
                <YouTubeLogo className="h-5 w-7" />
                YouTube Play & Save
              </span>
              <span className="inline-flex items-center gap-2.5">
                <FacebookLogo className="h-6 w-6" />
                Facebook Reels & Watch
              </span>
              <span className="inline-flex items-center gap-2.5">
                <TikTokLogo className="h-6 w-6" />
                TikTok Online & Save
              </span>
            </div>

            <p className="mt-8 text-sm text-slate-500 dark:text-slate-400">
              Need access or a password reset? Use{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Contact Avoxx
              </span>{' '}
              to message the developer on Telegram.
            </p>
          </section>

          {/* Right sign-in / forgot password card */}
          <section className="flex items-center lg:col-span-5">
            <div className="neon-ring-border neon-card-glow w-full rounded-2xl bg-white/95 p-7 backdrop-blur-xl dark:bg-[#0D111C]/92 sm:p-8">
              {view === 'login' ? (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                        Member Sign In
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        Enter your credentials to unlock the workspace.
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 via-violet-500/20 to-pink-500/20 text-cyan-700 dark:text-cyan-300">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                    <div>
                      <label
                        htmlFor="login-username"
                        className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                      >
                        User Name
                      </label>
                      <div className="relative mt-2">
                        <User
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="login-username"
                          name="username"
                          type="text"
                          autoComplete="username"
                          value={username}
                          onChange={(e) => {
                            setUsername(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder="Enter your username"
                          className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-white/12 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="login-password"
                          className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={openForgotView}
                          className="text-xs font-semibold text-cyan-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded dark:text-cyan-300 cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative mt-2">
                        <Lock
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="login-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder="Enter your password"
                          className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-white/12 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/60 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || fpBusy}
                      className="neon-btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-60 dark:focus-visible:ring-offset-[#0D111C] cursor-pointer"
                    >
                      {submitting ? 'Verifying...' : 'Unlock AV DOWNLOADER'}
                      {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                    </button>

                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
                      <span>or</span>
                      <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
                    </div>

                    <button
                      type="button"
                      disabled={submitting || fpBusy}
                      onClick={handleFingerprintSignIn}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 text-sm font-semibold text-cyan-700 transition-all hover:border-cyan-400 hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60 dark:text-cyan-300 cursor-pointer"
                    >
                      {fpBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Fingerprint className="h-4 w-4" aria-hidden="true" />
                      )}
                      {fpBusy ? 'Scanning Fingerprint...' : 'Sign in with Fingerprint'}
                    </button>
                    {!fpConfigured && (
                      <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                        First time? Sign in with password, then tap the Fingerprint icon in the top bar.
                      </p>
                    )}
                  </form>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                        Forgot Password
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        Verify your username to request a reset from Avoxx.
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/20 via-pink-500/20 to-cyan-500/20 text-violet-700 dark:text-cyan-300">
                      <KeyRound className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <form onSubmit={handleForgotSubmit} className="mt-6 space-y-5" noValidate>
                    <div>
                      <label
                        htmlFor="forgot-username"
                        className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                      >
                        Account User Name
                      </label>
                      <div className="relative mt-2">
                        <User
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="forgot-username"
                          name="recovery-username"
                          type="text"
                          value={recoveryUsername}
                          onChange={(e) => {
                            setRecoveryUsername(e.target.value);
                            if (recoveryError) setRecoveryError('');
                          }}
                          placeholder="Enter your username"
                          className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-white/12 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                          required
                        />
                      </div>
                    </div>

                    {recoveryError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
                      >
                        {recoveryError}
                      </div>
                    )}

                    {recoveryMessage && (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{recoveryMessage}</span>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <button
                        type="submit"
                        disabled={recoveryLoading}
                        className="neon-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        {recoveryLoading ? 'Submitting...' : 'Request Password Reset'}
                      </button>

                      <a
                        href={TELEGRAM_CONTACT_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 text-sm font-semibold text-cyan-700 transition-colors hover:bg-cyan-500/20 dark:text-cyan-300"
                      >
                        <TelegramLogo className="h-4 w-4" />
                        Message Avoxx on Telegram
                      </a>

                      <button
                        type="button"
                        onClick={() => setView('login')}
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/8 dark:hover:text-white cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Back to Sign In
                      </button>
                    </div>
                  </form>
                </>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-5 text-sm dark:border-white/10">
                <span className="text-slate-500 dark:text-slate-400">Developer: Avoxx</span>
                <a
                  href={TELEGRAM_CONTACT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-cyan-700 hover:underline dark:text-cyan-300 whitespace-nowrap"
                >
                  <TelegramLogo className="h-4 w-4" />
                  Contact Avoxx
                </a>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
