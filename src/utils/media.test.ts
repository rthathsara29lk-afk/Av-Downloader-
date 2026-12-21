import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDownloadCommand,
  detectPlatform,
  formatDuration,
  formatEstimatedSize,
  parseMediaUrl,
  sanitizeFileName,
  validateSafeExternalUrl,
} from './media';

test('detectPlatform identifies official YouTube, Facebook, and TikTok hosts only', () => {
  assert.equal(detectPlatform('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'youtube');
  assert.equal(detectPlatform('https://youtu.be/dQw4w9WgXcQ'), 'youtube');
  assert.equal(detectPlatform('https://www.facebook.com/watch/?v=123456789012'), 'facebook');
  assert.equal(detectPlatform('https://fb.watch/abc123/'), 'facebook');
  assert.equal(detectPlatform('https://www.tiktok.com/@creator/video/7234567890123456789'), 'tiktok');

  // Reject spoofed hosts and unsafe schemes
  assert.equal(detectPlatform('https://youtube.com.evil.example/watch?v=123456'), null);
  assert.equal(detectPlatform('javascript:alert(1)'), null);
  assert.equal(detectPlatform('http://127.0.0.1:8080/video'), null);
});

test('parseMediaUrl builds valid embed URLs across platforms', () => {
  const ytShort = parseMediaUrl('https://www.youtube.com/shorts/aqz-KE-bpKQ', 'youtube');
  assert.ok(ytShort);
  assert.equal(ytShort.videoId, 'aqz-KE-bpKQ');
  assert.equal(
    ytShort.embedUrl,
    'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0&modestbranding=1'
  );

  const fbReel = parseMediaUrl('https://www.facebook.com/reel/98765432109876', 'facebook');
  assert.ok(fbReel);
  assert.equal(fbReel.videoId, '98765432109876');
  assert.ok(fbReel.embedUrl?.startsWith('https://www.facebook.com/plugins/video.php?'));

  const tt = parseMediaUrl('https://www.tiktok.com/@avoxx/video/7106594312292453675', 'tiktok');
  assert.ok(tt);
  assert.equal(tt.videoId, '7106594312292453675');
  assert.equal(tt.embedUrl, 'https://www.tiktok.com/embed/v2/7106594312292453675');

  // Platform mismatch rejected
  assert.equal(parseMediaUrl('https://youtu.be/aqz-KE-bpKQ', 'tiktok'), null);
});

test('buildDownloadCommand escapes quotes and respects mp4, mp3, and wav quality', () => {
  const mp4Cmd = buildDownloadCommand('youtube', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'mp4', '1080p');
  assert.ok(mp4Cmd.includes('height<=1080'));
  assert.ok(mp4Cmd.includes('--merge-output-format mp4'));

  const mp3Cmd = buildDownloadCommand('tiktok', 'https://www.tiktok.com/@a/video/7106594312292453675', 'mp3', '320k');
  assert.ok(mp3Cmd.includes('--audio-format mp3'));
  assert.ok(mp3Cmd.includes('320K'));

  const wavCmd = buildDownloadCommand('facebook', 'https://www.facebook.com/watch/?v=123456', 'wav', '44khz-16');
  assert.ok(wavCmd.includes('--audio-format wav'));
  assert.ok(wavCmd.includes('44100'));

  const injected = buildDownloadCommand('youtube', "https://youtu.be/abc'def", 'mp4', '720p');
  assert.ok(injected.includes("'https://youtu.be/abc'\\''def'"));
});

test('formatEstimatedSize, formatDuration, sanitizeFileName, and URL check behave properly', () => {
  assert.equal(formatDuration(185), '3:05');
  assert.equal(formatDuration(3661), '1:01:01');
  assert.ok(formatEstimatedSize(180, 'mp4', '1080p').endsWith('MB'));
  assert.ok(formatEstimatedSize(600, 'mp4', '2160p').includes('GB'));
  assert.equal(sanitizeFileName('My Video: 4K / Mix!', 'MP3'), 'My_Video_4K_Mix.mp3');
  assert.equal(validateSafeExternalUrl('https://t.me/avoxx23'), true);
  assert.equal(validateSafeExternalUrl('javascript:void(0)'), false);
});
