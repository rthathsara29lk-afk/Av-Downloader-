import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  FileVideo,
  Film,
  Loader2,
  Play,
  Terminal,
  Trash2,
} from 'lucide-react';
import { APP_ASSETS, SAMPLE_MEDIA } from '../data/samples';
import type {
  DownloadHistoryItem,
  MediaFormat,
  MediaMetadata,
  Platform,
} from '../types/media';
import {
  buildDownloadCommand,
  formatDuration,
  formatEstimatedSize,
  formatOptionsByFormat,
  parseMediaUrl,
} from '../utils/media';
import { FacebookLogo, TikTokLogo, YouTubeLogo } from './BrandLogos';

interface MediaWorkspaceProps {
  platform: Platform;
  authToken: string;
  initialMedia: MediaMetadata | null;
  onAddHistory: (item: DownloadHistoryItem) => void;
  onSwitchToConvert: () => void;
  onAuthExpired: () => void;
}

const PLATFORM_META: Record<
  Platform,
  {
    name: string;
    heading: string;
    subtitle: string;
    placeholder: string;
    accentText: string;
    accentButton: string;
    glowClass: string;
  }
> = {
  youtube: {
    name: 'YouTube',
    heading: 'YouTube Online Player & Downloader',
    subtitle: 'Play YouTube videos online right inside the app and download audio or video in MP4, MP3, or WAV.',
    placeholder: 'https://www.youtube.com/watch?v=... or https://youtu.be/...',
    accentText: 'text-rose-600 dark:text-rose-400',
    accentButton: 'bg-rose-600 hover:bg-rose-500 text-white neon-yt-glow',
    glowClass: 'neon-yt-glow',
  },
  facebook: {
    name: 'Facebook',
    heading: 'Facebook Video Player & Downloader',
    subtitle: 'Play Facebook Watch videos and Reels online, then save audio or video in MP4, MP3, or WAV.',
    placeholder: 'https://www.facebook.com/watch/?v=... or https://fb.watch/...',
    accentText: 'text-blue-600 dark:text-blue-400',
    accentButton: 'bg-blue-600 hover:bg-blue-500 text-white neon-fb-glow',
    glowClass: 'neon-fb-glow',
  },
  tiktok: {
    name: 'TikTok',
    heading: 'TikTok Online Player & Download Page',
    subtitle: 'Stream vertical TikTok videos online and download audio or video in MP4, MP3, or WAV.',
    placeholder: 'https://www.tiktok.com/@creator/video/...',
    accentText: 'text-cyan-600 dark:text-cyan-300',
    accentButton: 'neon-btn-primary text-white neon-tt-glow',
    glowClass: 'neon-tt-glow',
  },
};

const FORMAT_LABELS: { id: MediaFormat; label: string; desc: string }[] = [
  { id: 'mp4', label: 'MP4 Video', desc: 'Video + audio' },
  { id: 'mp3', label: 'MP3 Audio', desc: 'Audio download' },
  { id: 'wav', label: 'WAV Studio', desc: 'Lossless audio' },
];

export function MediaWorkspace({
  platform,
  authToken,
  initialMedia,
  onAddHistory,
  onSwitchToConvert,
  onAuthExpired,
}: MediaWorkspaceProps) {
  const meta = PLATFORM_META[platform];
  const samples = SAMPLE_MEDIA[platform];

  const [urlInput, setUrlInput] = useState(initialMedia?.url ?? samples[0].url);
  const [media, setMedia] = useState<MediaMetadata>(initialMedia ?? samples[0]);
  const [playerActive, setPlayerActive] = useState(false);
  const [format, setFormat] = useState<MediaFormat>('mp4');
  const [qualityId, setQualityId] = useState('1080p');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lastSaved, setLastSaved] = useState<{
    filename: string;
    qualityLabel: string;
    format: MediaFormat;
  } | null>(null);

  useEffect(() => {
    const nextMedia =
      initialMedia && initialMedia.platform === platform
        ? initialMedia
        : SAMPLE_MEDIA[platform][0];
    setMedia(nextMedia);
    setUrlInput(nextMedia.url);
    setPlayerActive(false);
    setError('');
    setLastSaved(null);
  }, [platform, initialMedia]);

  useEffect(() => {
    const available = formatOptionsByFormat(format);
    if (!available.some((q) => q.id === qualityId)) {
      setQualityId(available[0].id);
    }
  }, [format, qualityId]);

  const qualityOptions = formatOptionsByFormat(format);
  const selectedQuality =
    qualityOptions.find((opt) => opt.id === qualityId) ?? qualityOptions[0];
  const estimatedSize = formatEstimatedSize(media.durationSec, format, selectedQuality.id);
  const downloadCommand = buildDownloadCommand(platform, media.url, format, selectedQuality.id);

  const fallbackThumb =
    platform === 'tiktok'
      ? APP_ASSETS.thumbVertical
      : platform === 'facebook'
        ? APP_ASSETS.thumbCity
        : APP_ASSETS.thumbMusic;

  async function handleInspect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLastSaved(null);

    const parsedLocal = parseMediaUrl(urlInput, platform);
    if (!parsedLocal) {
      setError(`Enter a valid ${meta.name} video URL to play or download.`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/media/inspect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ url: urlInput.trim(), platform }),
      });

      if (response.status === 401) {
        onAuthExpired();
        return;
      }

      const data = (await response.json()) as MediaMetadata & { error?: string };
      if (!response.ok) {
        setError(data.error || `Could not load ${meta.name} video metadata.`);
        return;
      }

      setMedia({
        ...data,
        thumbnailUrl: data.thumbnailUrl || fallbackThumb,
      });
      setPlayerActive(Boolean(data.embedUrl));
    } catch {
      setMedia({
        platform,
        videoId: parsedLocal.videoId,
        url: parsedLocal.canonicalUrl,
        embedUrl: parsedLocal.embedUrl,
        title: `${meta.name} Video Stream`,
        author: `${meta.name} Creator`,
        thumbnailUrl: fallbackThumb,
        durationSec: platform === 'tiktok' ? 45 : 180,
        source: 'fallback',
      });
      setPlayerActive(Boolean(parsedLocal.embedUrl));
    } finally {
      setLoading(false);
    }
  }

  async function handlePasteClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text.trim());
        setError('');
      }
    } catch {
      setError('Clipboard access blocked. Paste the link directly into the URL field.');
    }
  }

  function handleSelectSample(sample: MediaMetadata) {
    setUrlInput(sample.url);
    setMedia(sample);
    setPlayerActive(false);
    setError('');
    setLastSaved(null);
  }

  async function handleCopyCommand() {
    try {
      await navigator.clipboard.writeText(downloadCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copy failed — select and copy the command manually.');
    }
  }

  async function handleDownload() {
    setError('');
    setDownloading(true);
    try {
      const response = await fetch('/api/media/download-script', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          url: media.url,
          format,
          qualityId: selectedQuality.id,
          title: media.title,
        }),
      });

      if (response.status === 401) {
        onAuthExpired();
        return;
      }

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as { error?: string };
        setError(errBody.error || 'Could not prepare download package.');
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition') || '';
      const fileMatch = disposition.match(/filename="([^"]+)"/);
      const filename = fileMatch?.[1] || `av_downloader_${platform}_${selectedQuality.id}.txt`;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      const historyEntry: DownloadHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        platform,
        title: media.title,
        author: media.author,
        url: media.url,
        embedUrl: media.embedUrl,
        thumbnailUrl: media.thumbnailUrl || fallbackThumb,
        format,
        qualityId: selectedQuality.id,
        qualityLabel: selectedQuality.label,
        estimatedSize,
        command: downloadCommand,
        createdAt: new Date().toISOString(),
      };

      onAddHistory(historyEntry);
      setLastSaved({
        filename,
        qualityLabel: selectedQuality.label,
        format,
      });
    } catch {
      setError('Unable to reach server to prepare the download file.');
    } finally {
      setDownloading(false);
    }
  }

  function renderLogo(sizeClass = 'h-7 w-7') {
    if (platform === 'youtube') return <YouTubeLogo className="h-6 w-8 shrink-0" />;
    if (platform === 'facebook') return <FacebookLogo className={`${sizeClass} shrink-0`} />;
    return <TikTokLogo className={`${sizeClass} shrink-0`} />;
  }

  return (
    <div className="space-y-6">
      {/* Platform heading + URL input bar */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white/90 shadow-sm dark:border-white/10 dark:bg-white/6">
              {renderLogo('h-7 w-7')}
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {meta.heading}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                {meta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToConvert}
            className="inline-flex h-10 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white/90 px-4 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-400 hover:text-cyan-700 dark:border-white/12 dark:bg-white/6 dark:text-slate-200 dark:hover:border-cyan-400/60 dark:hover:text-cyan-300 sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            Convert Audio / Video
          </button>
        </div>

        {/* URL form */}
        <form onSubmit={handleInspect} className="neon-card-glow rounded-2xl bg-white/92 p-3 backdrop-blur-xl dark:bg-[#0D111C]/90">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <label htmlFor={`${platform}-url-input`} className="sr-only">
              {meta.name} video URL
            </label>
            <div className="relative flex-1">
              <input
                id={`${platform}-url-input`}
                type="url"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder={meta.placeholder}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-28 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                {urlInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrlInput('');
                      setError('');
                    }}
                    aria-label="Clear URL"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  aria-label="Paste URL from clipboard"
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-200/75 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-300/75 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/16 whitespace-nowrap cursor-pointer"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                  Paste
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer ${meta.accentButton}`}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              )}
              {loading ? 'Loading...' : 'Load & Play'}
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Quick pick sample links */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {samples.map((sample) => {
            const active = media.url === sample.url;
            return (
              <button
                key={sample.url}
                type="button"
                onClick={() => handleSelectSample(sample)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/12 text-cyan-700 dark:border-cyan-400/50 dark:bg-cyan-400/12 dark:text-cyan-300'
                    : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {sample.title.split('—')[0].trim()}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-column split: Online Video Player + Audio/Video Download Section */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Online Video Player */}
        <div className="neon-card-glow flex flex-col overflow-hidden rounded-2xl bg-white/92 backdrop-blur-xl dark:bg-[#0D111C]/90 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 sm:px-5 dark:border-white/8">
            <div className="flex min-w-0 items-center gap-2">
              {renderLogo('h-5 w-5')}
              <h2 className="font-display text-sm font-semibold text-slate-900 sm:text-base dark:text-white whitespace-nowrap">
                Online Play<span className="hidden sm:inline"> Video</span>
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {media.embedUrl && (
                <button
                  type="button"
                  onClick={() => setPlayerActive((prev) => !prev)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/14 whitespace-nowrap cursor-pointer"
                >
                  {playerActive ? 'Show Thumbnail' : 'Play Online Now'}
                </button>
              )}
              <a
                href={media.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-300 whitespace-nowrap"
              >
                Open
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="relative bg-slate-950">
            {platform === 'tiktok' ? (
              <div className="flex justify-center px-4 py-4">
                <div className="relative w-full max-w-[290px] overflow-hidden rounded-xl border border-white/12 bg-black shadow-2xl aspect-[9/16]">
                  {playerActive && media.embedUrl ? (
                    <iframe
                      src={media.embedUrl}
                      title={media.title}
                      className="h-full w-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  ) : (
                    <div className="relative h-full w-full">
                      <img
                        src={media.thumbnailUrl || fallbackThumb}
                        alt={media.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = fallbackThumb;
                        }}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <button
                        type="button"
                        onClick={() => setPlayerActive(true)}
                        aria-label={`Play ${media.title} online`}
                        className="neon-tt-glow absolute left-1/2 top-1/2 flex h-15 w-15 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-slate-950 transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Play className="ml-1 h-6 w-6 fill-current" aria-hidden="true" />
                      </button>
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <p className="text-xs font-medium text-cyan-300">{media.author}</p>
                        <p className="mt-1 line-clamp-2 text-sm font-semibold">{media.title}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="relative w-full aspect-video">
                {playerActive && media.embedUrl ? (
                  <iframe
                    src={media.embedUrl}
                    title={media.title}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                ) : (
                  <div className="relative h-full w-full">
                    <img
                      src={media.thumbnailUrl || fallbackThumb}
                      alt={media.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = fallbackThumb;
                      }}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <button
                      type="button"
                      onClick={() => setPlayerActive(true)}
                      aria-label={`Play ${media.title} online`}
                      className={`absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-950 transition-transform hover:scale-105 cursor-pointer ${meta.glowClass}`}
                    >
                      <Play className="ml-1 h-7 w-7 fill-current" aria-hidden="true" />
                    </button>
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white">
                      <div>
                        <p className="text-xs font-medium text-white/80">{media.author}</p>
                        <h3 className="mt-0.5 line-clamp-1 font-display text-lg font-semibold">
                          {media.title}
                        </h3>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-white/90">
                        {formatDuration(media.durationSec)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200/80 px-5 py-3.5 dark:border-white/8">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white line-clamp-1">
              {media.title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{media.author}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{meta.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatDuration(media.durationSec)}</span>
              {media.videoId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">ID {media.videoId}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Audio & Video Download Studio */}
        <div className="neon-ring-border neon-card-glow flex flex-col rounded-2xl bg-white/92 p-5 backdrop-blur-xl sm:p-6 dark:bg-[#0D111C]/90 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {renderLogo('h-5 w-5')}
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Download Audio & Video
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose MP4 video, MP3 audio, or WAV studio
                </p>
              </div>
            </div>
            <span className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${meta.accentText}`}>
              ~{estimatedSize}
            </span>
          </div>

          {/* Format selector (MP4, MP3, WAV) */}
          <div className="mt-5">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Output Format
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {FORMAT_LABELS.map((item) => {
                const active = format === item.id;
                const Icon = item.id === 'mp4' ? FileVideo : FileAudio;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormat(item.id)}
                    aria-pressed={active}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/12 text-slate-900 dark:border-cyan-400 dark:bg-cyan-400/14 dark:text-white'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-white/4 dark:text-slate-300 dark:hover:bg-white/8'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-cyan-600 dark:text-cyan-300' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span className="mt-1.5 text-sm font-semibold whitespace-nowrap">
                      {item.id.toUpperCase()}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quality selector in compact 2-column grid */}
          <div className="mt-4">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Quality ({format.toUpperCase()})
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {qualityOptions.map((option) => {
                const selected = option.id === selectedQuality.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setQualityId(option.id)}
                    aria-pressed={selected}
                    className={`flex flex-col rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-violet-500 bg-violet-500/12 text-slate-900 dark:border-violet-400 dark:bg-violet-500/18 dark:text-white'
                        : 'border-slate-200 bg-transparent text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="text-xs font-semibold whitespace-nowrap">{option.label}</span>
                    <span className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {option.bitrateOrRes}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Download CTA */}
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="neon-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60 cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {downloading
                ? 'Preparing Download...'
                : `Download ${format.toUpperCase()} · ${selectedQuality.label}`}
            </button>

            <button
              type="button"
              onClick={handleCopyCommand}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-cyan-400 hover:text-cyan-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  Command Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Direct Download Command
                </>
              )}
            </button>
          </div>

          {/* Command helper */}
          <div className="mt-4 border-t border-slate-200 pt-3.5 dark:border-white/10">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
              Download command helper
            </div>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-2.5 font-mono text-[11px] leading-relaxed text-cyan-300 dark:bg-black/60">
              {downloadCommand}
            </pre>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Saves a ready-to-run download helper for {format.toUpperCase()} and logs it to
              History. Use Convert Audio / Video for direct local file conversion.
            </p>
          </div>

          {lastSaved && (
            <div
              role="status"
              className="mt-3.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
            >
              Saved <span className="font-mono font-semibold">{lastSaved.filename}</span> (
              {lastSaved.format.toUpperCase()} · {lastSaved.qualityLabel}) and added to History.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
