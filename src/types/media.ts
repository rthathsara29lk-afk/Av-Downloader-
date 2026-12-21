export type Platform = 'youtube' | 'facebook' | 'tiktok';

export type NavSection = Platform | 'audio' | 'convert' | 'history' | 'contact';

export type MediaFormat = 'mp4' | 'mp3' | 'wav';

export type ThemeMode = 'dark' | 'light';

export interface RatingEntry {
  id: string;
  username: string;
  stars: number;
  comment: string;
  updatedAt: string;
}

export interface RatingSummary {
  average: number;
  total: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  entries: RatingEntry[];
  userRating: RatingEntry | null;
}

export interface LyricLine {
  timeSec: number | null;
  text: string;
}

export interface SavedSong {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  lyrics: string;
  coverUrl: string;
  isDemo?: boolean;
  bpm?: number;
  baseFreq?: number;
  createdAt: string;
}

export interface QualityOption {
  id: string;
  label: string;
  detail: string;
  bitrateOrRes: string;
  estimatedMbps: number;
}

export interface ParsedMedia {
  platform: Platform;
  videoId: string | null;
  canonicalUrl: string;
  embedUrl: string | null;
  supportsInlineEmbed: boolean;
}

export interface MediaMetadata {
  platform: Platform;
  videoId: string | null;
  url: string;
  embedUrl: string | null;
  title: string;
  author: string;
  thumbnailUrl: string;
  durationSec: number;
  source: 'oembed' | 'sample' | 'fallback';
}

export interface DownloadHistoryItem {
  id: string;
  platform: Platform;
  title: string;
  author: string;
  url: string;
  embedUrl: string | null;
  thumbnailUrl: string;
  format: MediaFormat;
  qualityId: string;
  qualityLabel: string;
  estimatedSize: string;
  command: string;
  createdAt: string;
}
