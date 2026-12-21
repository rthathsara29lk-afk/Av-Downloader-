import type { LyricLine, SavedSong } from '../types/media';

const TIMESTAMP_REGEX = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,2}))?\]\s*(.*)$/;

export function parseLyrics(rawLyrics: string): LyricLine[] {
  if (!rawLyrics.trim()) return [];
  return rawLyrics
    .split(/\r?\n/)
    .map((rawLine): LyricLine => {
      const trimmed = rawLine.trim();
      const match = trimmed.match(TIMESTAMP_REGEX);
      if (match) {
        const mins = Number(match[1]);
        const secs = Number(match[2]);
        const frac = match[3] ? Number(`0.${match[3]}`) : 0;
        return {
          timeSec: mins * 60 + secs + frac,
          text: match[4].trim(),
        };
      }
      return {
        timeSec: null,
        text: trimmed,
      };
    });
}

export function findActiveLyricIndex(lines: LyricLine[], currentTimeSec: number): number {
  let activeIndex = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const time = lines[i].timeSec;
    if (time !== null && currentTimeSec >= time) {
      activeIndex = i;
    }
  }
  return activeIndex;
}

export function formatTimestampTag(timeSec: number): string {
  const safe = Math.max(0, Math.floor(timeSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}]`;
}

export function isValidSavedSong(value: unknown): value is SavedSong {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.artist === 'string' &&
    typeof candidate.lyrics === 'string' &&
    typeof candidate.durationSec === 'number' &&
    typeof candidate.createdAt === 'string'
  );
}
