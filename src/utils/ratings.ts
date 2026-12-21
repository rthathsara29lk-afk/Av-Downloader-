import type { RatingEntry, RatingSummary } from '../types/media';

const STAR_LABELS: Record<number, string> = {
  1: 'Needs Work',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Awesome!',
};

export function getRatingLabel(stars: number): string {
  return STAR_LABELS[Math.round(stars)] || 'Tap a star to rate';
}

export function validateRatingStars(stars: unknown): number | null {
  if (typeof stars !== 'number' || !Number.isInteger(stars)) return null;
  if (stars < 1 || stars > 5) return null;
  return stars;
}

export function computeRatingStats(
  entries: RatingEntry[],
  currentUsername?: string
): RatingSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let sum = 0;
  let validCount = 0;
  for (const entry of entries) {
    const stars = validateRatingStars(entry.stars);
    if (stars === null) continue;
    sum += stars;
    validCount += 1;
    distribution[stars as 1 | 2 | 3 | 4 | 5] += 1;
  }

  const average = validCount > 0 ? Number((sum / validCount).toFixed(1)) : 0;
  const sorted = [...entries].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const userRating = currentUsername
    ? sorted.find((e) => e.username.toLowerCase() === currentUsername.toLowerCase()) ?? null
    : null;

  return {
    average,
    total: validCount,
    distribution,
    entries: sorted,
    userRating,
  };
}
