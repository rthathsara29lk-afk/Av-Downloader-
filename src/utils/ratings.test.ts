import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRatingStats, getRatingLabel, validateRatingStars } from './ratings';

test('validateRatingStars accepts integers 1..5 only', () => {
  assert.equal(validateRatingStars(1), 1);
  assert.equal(validateRatingStars(5), 5);
  assert.equal(validateRatingStars(0), null);
  assert.equal(validateRatingStars(6), null);
  assert.equal(validateRatingStars(3.5), null);
  assert.equal(validateRatingStars('5'), null);
});

test('computeRatingStats aggregates average, distribution, and user rating accurately', () => {
  const summary = computeRatingStats(
    [
      { id: '1', username: 'Ava', stars: 5, comment: 'Love it!', updatedAt: '2026-12-20T01:00:00Z' },
      { id: '2', username: 'Ben', stars: 4, comment: 'Clean UI', updatedAt: '2026-12-20T02:00:00Z' },
      { id: '3', username: 'Avoxx23', stars: 5, comment: 'Smooth neon', updatedAt: '2026-12-20T03:00:00Z' },
    ],
    'Avoxx23'
  );

  assert.equal(summary.total, 3);
  assert.equal(summary.average, 4.7);
  assert.equal(summary.distribution[5], 2);
  assert.equal(summary.distribution[4], 1);
  assert.equal(summary.userRating?.stars, 5);
  assert.equal(summary.entries[0].username, 'Avoxx23');
});

test('getRatingLabel returns readable labels', () => {
  assert.equal(getRatingLabel(5), 'Awesome!');
  assert.equal(getRatingLabel(3), 'Good');
  assert.equal(getRatingLabel(0), 'Tap a star to rate');
});
