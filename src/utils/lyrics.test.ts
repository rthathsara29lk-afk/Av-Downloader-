import test from 'node:test';
import assert from 'node:assert/strict';
import { findActiveLyricIndex, formatTimestampTag, parseLyrics } from './lyrics';

test('parseLyrics parses timestamped LRC lines and plain text lines', () => {
  const lines = parseLyrics('[00:05] First neon line\n[01:12.5] Chorus drop\nPlain lyric line');
  assert.equal(lines.length, 3);
  assert.equal(lines[0].timeSec, 5);
  assert.equal(lines[0].text, 'First neon line');
  assert.equal(lines[1].timeSec, 72.5);
  assert.equal(lines[1].text, 'Chorus drop');
  assert.equal(lines[2].timeSec, null);
  assert.equal(lines[2].text, 'Plain lyric line');
});

test('findActiveLyricIndex selects the most recent line matching playback time', () => {
  const lines = parseLyrics('[00:00] Intro\n[00:10] Verse\n[00:25] Hook');
  assert.equal(findActiveLyricIndex(lines, 0), 0);
  assert.equal(findActiveLyricIndex(lines, 9.8), 0);
  assert.equal(findActiveLyricIndex(lines, 10), 1);
  assert.equal(findActiveLyricIndex(lines, 40), 2);
});

test('formatTimestampTag formats mm:ss tags cleanly', () => {
  assert.equal(formatTimestampTag(0), '[00:00]');
  assert.equal(formatTimestampTag(65), '[01:05]');
  assert.equal(formatTimestampTag(194), '[03:14]');
});
