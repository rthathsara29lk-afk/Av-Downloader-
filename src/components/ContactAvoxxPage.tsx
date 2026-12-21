import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, Loader2, Send, Star } from 'lucide-react';
import { APP_ASSETS } from '../data/samples';
import type { RatingSummary } from '../types/media';
import { getRatingLabel } from '../utils/ratings';
import { FacebookLogo, TelegramLogo, TikTokLogo, YouTubeLogo } from './BrandLogos';

interface ContactAvoxxPageProps {
  authToken: string;
  onAuthExpired: () => void;
}

const SOCIAL_LINKS = [
  {
    id: 'youtube',
    name: 'YouTube',
    handle: '@thathsara23',
    description: 'Watch videos, music & updates',
    href: 'https://www.youtube.com/@thathsara23',
    borderHover: 'hover:border-rose-400/70',
    glowClass: 'neon-yt-glow',
    ctaClass: 'bg-rose-600 hover:bg-rose-500 text-white',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    handle: '@avoxx23',
    description: 'Direct chat, access & support',
    href: 'https://t.me/avoxx23',
    borderHover: 'hover:border-cyan-400/70',
    glowClass: 'shadow-[0_8px_24px_-8px_rgba(6,182,212,0.5)]',
    ctaClass: 'bg-cyan-600 hover:bg-cyan-500 text-white',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handle: 'Avoxx Official',
    description: 'Follow posts & reels on Facebook',
    href: 'https://www.facebook.com/share/1CjsA6Yx2S/',
    borderHover: 'hover:border-blue-400/70',
    glowClass: 'neon-fb-glow',
    ctaClass: 'bg-blue-600 hover:bg-blue-500 text-white',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    handle: '@avoxx4',
    description: 'Short clips & creator edits',
    href: 'https://www.tiktok.com/@avoxx4?_r=1&_t=ZS-9CODkAUO2bZ',
    borderHover: 'hover:border-pink-400/70',
    glowClass: 'neon-tt-glow',
    ctaClass: 'neon-btn-primary text-white',
  },
] as const;

export function ContactAvoxxPage({ authToken, onAuthExpired }: ContactAvoxxPageProps) {
  const [summary, setSummary] = useState<RatingSummary>({
    average: 0,
    total: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    entries: [],
    userRating: null,
  });
  const [loadingRatings, setLoadingRatings] = useState(true);
  const [selectedStars, setSelectedStars] = useState(0);
  const [hoverStars, setHoverStars] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadRatings() {
      try {
        const response = await fetch('/api/ratings', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (response.status === 401) {
          onAuthExpired();
          return;
        }
        if (!response.ok) return;
        const data = (await response.json()) as RatingSummary;
        if (cancelled) return;
        setSummary(data);
        if (data.userRating) {
          setSelectedStars(data.userRating.stars);
          setComment(data.userRating.comment || '');
        }
      } catch {
        // Ignore transient offline errors
      } finally {
        if (!cancelled) setLoadingRatings(false);
      }
    }
    loadRatings();
    return () => {
      cancelled = true;
    };
  }, [authToken, onAuthExpired]);

  async function handleSubmitRating(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccessMsg('');

    if (selectedStars < 1 || selectedStars > 5) {
      setError('Tap one of the 5 stars above to choose your rating.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/ratings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          stars: selectedStars,
          comment: comment.trim(),
        }),
      });

      if (response.status === 401) {
        onAuthExpired();
        return;
      }

      const data = (await response.json()) as RatingSummary & { error?: string };
      if (!response.ok) {
        setError(data.error || 'Could not save your rating right now.');
        return;
      }

      setSummary(data);
      setSuccessMsg(`Thank you! Your ${selectedStars}-star rating has been saved.`);
    } catch {
      setError('Unable to reach server. Please try submitting your rating again.');
    } finally {
      setSubmitting(false);
    }
  }

  function renderSocialLogo(id: (typeof SOCIAL_LINKS)[number]['id']) {
    if (id === 'youtube') return <YouTubeLogo className="h-7 w-9 shrink-0" />;
    if (id === 'telegram') {
      return (
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white shadow-sm">
          <TelegramLogo className="h-5 w-5" />
        </span>
      );
    }
    if (id === 'facebook') return <FacebookLogo className="h-9 w-9 shrink-0" />;
    return <TikTokLogo className="h-9 w-9 shrink-0" />;
  }

  const displayStars = hoverStars || selectedStars;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        {/* Hero Profile Header with App Logo */}
        <section className="neon-ring-border neon-card-glow flex flex-col items-start justify-between gap-6 rounded-2xl bg-white/82 p-6 backdrop-blur-xl sm:flex-row sm:items-center sm:p-8 dark:bg-[#0B0F1A]/78">
          <div className="flex items-center gap-4 sm:gap-5">
            <img
              src={APP_ASSETS.emblem}
              alt="AV DOWNLOADER logo"
              referrerPolicy="no-referrer"
              className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-xl ring-2 ring-cyan-400/50 sm:h-20 sm:w-20"
            />
            <div>
              <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                AV DOWNLOADER · Official Developer Page
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Contact <span className="neon-gradient-text">Avoxx</span>
              </h1>
              <p className="mt-1 max-w-xl text-sm text-slate-700 dark:text-slate-200">
                Connect with Developer Avoxx across YouTube, Telegram, Facebook, and TikTok — or
                rate your experience below.
              </p>
            </div>
          </div>

          <a
            href="https://t.me/avoxx23"
            target="_blank"
            rel="noopener noreferrer"
            className="neon-btn-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white whitespace-nowrap shrink-0"
          >
            <TelegramLogo className="h-4 w-4" />
            Message on Telegram
          </a>
        </section>

        {/* 2-Column Layout: Social Links Grid + Interactive Rate Us Card */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Official Social Link Buttons */}
          <section className="space-y-4 lg:col-span-6">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white drop-shadow-sm">
              Official Links
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group neon-card-glow flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/85 p-4 backdrop-blur-xl transition-all duration-150 hover:-translate-y-0.5 dark:border-white/12 dark:bg-[#0B0F1A]/80 ${item.borderHover}`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {renderSocialLogo(item.id)}
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </h3>
                      <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {item.handle} · {item.description}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-all whitespace-nowrap ${item.ctaClass} ${item.glowClass}`}
                  >
                    Open
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </section>

          {/* Right: Working Rate Us Section */}
          <section className="neon-ring-border neon-card-glow rounded-2xl bg-white/86 p-6 backdrop-blur-xl dark:bg-[#0B0F1A]/82 lg:col-span-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Rate Us
                </h2>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                  Share how much you enjoy AV DOWNLOADER.
                </p>
              </div>
              <div className="text-right">
                <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {summary.total > 0 ? summary.average.toFixed(1) : '—'}
                  <span className="ml-0.5 text-sm font-medium text-amber-500">/5</span>
                </div>
                <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {summary.total} {summary.total === 1 ? 'rating' : 'ratings'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitRating} className="mt-5 space-y-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Your Rating
                </span>
                <div
                  className="mt-2 flex flex-wrap items-center gap-2"
                  role="radiogroup"
                  aria-label="Rate AV DOWNLOADER from 1 to 5 stars"
                  onMouseLeave={() => setHoverStars(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= displayStars;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={selectedStars === star}
                        aria-label={`Rate ${star} out of 5 stars`}
                        onMouseEnter={() => setHoverStars(star)}
                        onClick={() => {
                          setSelectedStars(star);
                          setError('');
                          setSuccessMsg('');
                        }}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50/90 transition-all hover:scale-105 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-white/12 dark:bg-white/6 cursor-pointer"
                      >
                        <Star
                          className={`h-6 w-6 transition-colors ${
                            active
                              ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                  <span className="ml-1 text-sm font-semibold text-amber-600 dark:text-amber-300">
                    {getRatingLabel(displayStars)}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="rate-comment"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Short Feedback (optional)
                </label>
                <textarea
                  id="rate-comment"
                  rows={3}
                  maxLength={280}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell Avoxx what you love or what feature you want next..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/90 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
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

              {successMsg && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="neon-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                {summary.userRating ? 'Update My Rating' : 'Submit Rating'}
              </button>
            </form>

            {/* Star Breakdown & Recent Feedback */}
            <div className="mt-6 border-t border-slate-200/80 pt-5 dark:border-white/10">
              {loadingRatings ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading ratings...</p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    {([5, 4, 3, 2, 1] as const).map((star) => {
                      const count = summary.distribution[star];
                      const pct = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0;
                      return (
                        <div key={star} className="flex items-center gap-2.5 text-xs">
                          <span className="w-6 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {star}★
                          </span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-pink-500 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-7 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {summary.entries.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Recent Feedback
                      </p>
                      <div className="max-h-36 space-y-2 overflow-y-auto pr-1">
                        {summary.entries.slice(0, 5).map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-xl border border-slate-200/70 bg-slate-50/75 px-3 py-2 text-xs dark:border-white/8 dark:bg-white/[0.04]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {entry.username}
                              </span>
                              <span className="font-mono text-amber-500">
                                {'★'.repeat(entry.stars)}
                                {'☆'.repeat(5 - entry.stars)}
                              </span>
                            </div>
                            {entry.comment && (
                              <p className="mt-1 text-slate-600 dark:text-slate-300">
                                {entry.comment}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
      </div>
    </div>
  );
}
