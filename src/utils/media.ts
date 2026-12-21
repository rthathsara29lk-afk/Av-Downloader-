import type {
  DownloadHistoryItem,
  MediaFormat,
  ParsedMedia,
  Platform,
  QualityOption,
} from '../types/media';

export const TELEGRAM_CONTACT_URL = 'https://t.me/avoxx23';

export const QUALITY_OPTIONS: Record<MediaFormat, QualityOption[]> = {
  mp4: [
    { id: '2160p', label: '2160p 4K', detail: 'Ultra HD H.264', bitrateOrRes: '3840x2160', estimatedMbps: 14.5 },
    { id: '1080p', label: '1080p Full HD', detail: '60fps crisp video', bitrateOrRes: '1920x1080', estimatedMbps: 5.5 },
    { id: '720p', label: '720p HD', detail: 'Balanced size & clarity', bitrateOrRes: '1280x720', estimatedMbps: 2.8 },
    { id: '480p', label: '480p SD', detail: 'Fast mobile stream', bitrateOrRes: '854x480', estimatedMbps: 1.3 },
    { id: '360p', label: '360p Compact', detail: 'Low bandwidth save', bitrateOrRes: '640x360', estimatedMbps: 0.7 },
  ],
  mp3: [
    { id: '320k', label: '320 kbps', detail: 'Studio MP3 audio', bitrateOrRes: '320k CBR', estimatedMbps: 0.32 },
    { id: '256k', label: '256 kbps', detail: 'High fidelity MP3', bitrateOrRes: '256k CBR', estimatedMbps: 0.256 },
    { id: '192k', label: '192 kbps', detail: 'Standard music', bitrateOrRes: '192k CBR', estimatedMbps: 0.192 },
    { id: '128k', label: '128 kbps', detail: 'Lightweight voice', bitrateOrRes: '128k CBR', estimatedMbps: 0.128 },
  ],
  wav: [
    { id: '48khz-24', label: '48kHz / 24-bit', detail: 'Mastering uncompressed', bitrateOrRes: '2304 kbps', estimatedMbps: 2.304 },
    { id: '48khz-16', label: '48kHz / 16-bit', detail: 'Broadcast video audio', bitrateOrRes: '1536 kbps', estimatedMbps: 1.536 },
    { id: '44khz-16', label: '44.1kHz / 16-bit', detail: 'CD quality PCM', bitrateOrRes: '1411 kbps', estimatedMbps: 1.411 },
  ],
};

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
  'www.fb.watch',
]);

const TIKTOK_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
]);

function normalizeUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function validateSafeExternalUrl(rawUrl: string): boolean {
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) return false;
  return parsed.protocol === 'https:' || parsed.protocol === 'http:';
}

export function detectPlatform(rawUrl: string): Platform | null {
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  if (YOUTUBE_HOSTS.has(host)) return 'youtube';
  if (FACEBOOK_HOSTS.has(host)) return 'facebook';
  if (TIKTOK_HOSTS.has(host)) return 'tiktok';
  return null;
}

function extractYouTubeId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);
  let id: string | null = null;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    id = segments[0] ?? null;
  } else if (parsed.searchParams.has('v')) {
    id = parsed.searchParams.get('v');
  } else if (
    segments.length >= 2 &&
    ['embed', 'shorts', 'live', 'v'].includes(segments[0])
  ) {
    id = segments[1];
  }

  if (!id) return null;
  return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}

function extractFacebookVideoId(parsed: URL): string | null {
  const watchV = parsed.searchParams.get('v');
  if (watchV && /^\d{5,25}$/.test(watchV)) return watchV;

  const segments = parsed.pathname.split('/').filter(Boolean);
  const videosIdx = segments.indexOf('videos');
  if (videosIdx !== -1 && segments[videosIdx + 1] && /^\d{5,25}$/.test(segments[videosIdx + 1])) {
    return segments[videosIdx + 1];
  }
  const reelIdx = segments.indexOf('reel');
  if (reelIdx !== -1 && segments[reelIdx + 1] && /^\d{5,25}$/.test(segments[reelIdx + 1])) {
    return segments[reelIdx + 1];
  }
  return null;
}

function extractTikTokVideoId(parsed: URL): string | null {
  const segments = parsed.pathname.split('/').filter(Boolean);
  const videoIdx = segments.indexOf('video');
  if (videoIdx !== -1 && segments[videoIdx + 1] && /^\d{8,25}$/.test(segments[videoIdx + 1])) {
    return segments[videoIdx + 1];
  }
  const embedIdx = segments.indexOf('v2');
  if (embedIdx !== -1 && segments[embedIdx + 1] && /^\d{8,25}$/.test(segments[embedIdx + 1])) {
    return segments[embedIdx + 1];
  }
  return null;
}

export function parseMediaUrl(rawUrl: string, expectedPlatform?: Platform): ParsedMedia | null {
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) return null;

  const platform = detectPlatform(parsed.toString());
  if (!platform) return null;
  if (expectedPlatform && platform !== expectedPlatform) return null;

  const canonicalUrl = parsed.toString();

  if (platform === 'youtube') {
    const videoId = extractYouTubeId(parsed);
    const embedUrl = videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`
      : null;
    return {
      platform,
      videoId,
      canonicalUrl: videoId ? `https://www.youtube.com/watch?v=${videoId}` : canonicalUrl,
      embedUrl,
      supportsInlineEmbed: Boolean(embedUrl),
    };
  }

  if (platform === 'facebook') {
    const videoId = extractFacebookVideoId(parsed);
    const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonicalUrl)}&show_text=false&width=560`;
    return {
      platform,
      videoId,
      canonicalUrl,
      embedUrl,
      supportsInlineEmbed: true,
    };
  }

  const videoId = extractTikTokVideoId(parsed);
  const embedUrl = videoId
    ? `https://www.tiktok.com/embed/v2/${videoId}`
    : null;
  return {
    platform,
    videoId,
    canonicalUrl,
    embedUrl,
    supportsInlineEmbed: Boolean(embedUrl),
  };
}

export function formatOptionsByFormat(format: MediaFormat): QualityOption[] {
  return QUALITY_OPTIONS[format];
}

export function formatEstimatedSize(
  durationSec: number,
  format: MediaFormat,
  qualityId: string
): string {
  const options = QUALITY_OPTIONS[format];
  const matched = options.find((opt) => opt.id === qualityId) ?? options[0];
  const safeDuration = Math.max(10, Number.isFinite(durationSec) ? durationSec : 180);
  const bytes = (safeDuration * matched.estimatedMbps * 1_000_000) / 8;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${Math.max(0.5, mb).toFixed(1)} MB`;
}

export function formatDuration(durationSec: number): string {
  const total = Math.max(0, Math.round(durationSec));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function sanitizeFileName(title: string, ext: string): string {
  const base = title
    .replace(/[^a-zA-Z0-9._ -]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 64);
  const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp4';
  return `${base || 'av_downloader_media'}.${cleanExt}`;
}

function shellSingleQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function buildDownloadCommand(
  platform: Platform,
  url: string,
  format: MediaFormat,
  qualityId: string
): string {
  const quotedUrl = shellSingleQuote(url.trim());
  const outputTemplate = shellSingleQuote(`%(title)s [${platform}-${qualityId}].%(ext)s`);

  if (format === 'mp3') {
    const bitrate = qualityId.replace(/[^0-9]/g, '') || '320';
    return `yt-dlp -x --audio-format mp3 --audio-quality ${bitrate}K -o ${outputTemplate} ${quotedUrl}`;
  }

  if (format === 'wav') {
    const sampleRate = qualityId.startsWith('44') ? '44100' : '48000';
    return `yt-dlp -x --audio-format wav --postprocessor-args "ffmpeg:-ar ${sampleRate}" -o ${outputTemplate} ${quotedUrl}`;
  }

  const height = qualityId.replace(/[^0-9]/g, '') || '1080';
  return `yt-dlp -f "bestvideo[height<=${height}]+bestaudio/best[height<=${height}]/best" --merge-output-format mp4 -o ${outputTemplate} ${quotedUrl}`;
}

export function isValidHistoryItem(item: unknown): item is DownloadHistoryItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    (candidate.platform === 'youtube' ||
      candidate.platform === 'facebook' ||
      candidate.platform === 'tiktok') &&
    typeof candidate.title === 'string' &&
    typeof candidate.url === 'string' &&
    (candidate.format === 'mp4' ||
      candidate.format === 'mp3' ||
      candidate.format === 'wav') &&
    typeof candidate.qualityId === 'string' &&
    typeof candidate.createdAt === 'string'
  );
}
