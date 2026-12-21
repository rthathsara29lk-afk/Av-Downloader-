import type { MediaMetadata, Platform } from '../types/media';

export const APP_ASSETS = {
  loginBackdrop: '/src/assets/images/login_neon_backdrop_1797783506131.jpg',
  emblem: '/src/assets/images/av_downloader_emblem_1797783506501.jpg',
  thumbMusic: '/src/assets/images/sample_thumb_music_1797783506482.jpg',
  thumbCity: '/src/assets/images/sample_thumb_city_1797783507698.jpg',
  thumbVertical: '/src/assets/images/sample_thumb_vertical_1797783508375.jpg',
};

export const SAMPLE_MEDIA: Record<Platform, MediaMetadata[]> = {
  youtube: [
    {
      platform: 'youtube',
      videoId: 'aqz-KE-bpKQ',
      url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0&modestbranding=1',
      title: 'Big Buck Bunny 60fps 4K — Open Movie Showcase',
      author: 'Blender Foundation',
      thumbnailUrl: APP_ASSETS.thumbMusic,
      durationSec: 635,
      source: 'sample',
    },
    {
      platform: 'youtube',
      videoId: 'LXb3EKWsInQ',
      url: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/LXb3EKWsInQ?rel=0&modestbranding=1',
      title: 'Costa Rica in 4K 60fps HDR (Ultra HD Demo)',
      author: 'Jacob + Katie Schwarz',
      thumbnailUrl: APP_ASSETS.thumbCity,
      durationSec: 314,
      source: 'sample',
    },
    {
      platform: 'youtube',
      videoId: 'K4DyBUG242c',
      url: 'https://www.youtube.com/watch?v=K4DyBUG242c',
      embedUrl: 'https://www.youtube-nocookie.com/embed/K4DyBUG242c?rel=0&modestbranding=1',
      title: 'Cartoon, Jéja - On & On (feat. Daniel Levi)',
      author: 'NoCopyrightSounds',
      thumbnailUrl: APP_ASSETS.thumbMusic,
      durationSec: 208,
      source: 'sample',
    },
  ],
  facebook: [
    {
      platform: 'facebook',
      videoId: '10153231379946729',
      url: 'https://www.facebook.com/facebook/videos/10153231379946729/',
      embedUrl:
        'https://www.facebook.com/plugins/video.php?href=' +
        encodeURIComponent('https://www.facebook.com/facebook/videos/10153231379946729/') +
        '&show_text=false&width=560',
      title: 'Night Skyline Hyperlapse — Official Featured Clip',
      author: 'Meta Video Showcase',
      thumbnailUrl: APP_ASSETS.thumbCity,
      durationSec: 148,
      source: 'sample',
    },
    {
      platform: 'facebook',
      videoId: '10155278547321729',
      url: 'https://www.facebook.com/facebook/videos/10155278547321729/',
      embedUrl:
        'https://www.facebook.com/plugins/video.php?href=' +
        encodeURIComponent('https://www.facebook.com/facebook/videos/10155278547321729/') +
        '&show_text=false&width=560',
      title: 'Studio Session — Sound Design Live Reel',
      author: 'Audio Lab Official',
      thumbnailUrl: APP_ASSETS.thumbMusic,
      durationSec: 96,
      source: 'sample',
    },
  ],
  tiktok: [
    {
      platform: 'tiktok',
      videoId: '6718335390845095173',
      url: 'https://www.tiktok.com/@scout2015/video/6718335390845095173',
      embedUrl: 'https://www.tiktok.com/embed/v2/6718335390845095173',
      title: 'Midnight Neon Alley — Vertical Cinema Reel',
      author: '@scout2015',
      thumbnailUrl: APP_ASSETS.thumbVertical,
      durationSec: 34,
      source: 'sample',
    },
    {
      platform: 'tiktok',
      videoId: '7106594312292453675',
      url: 'https://www.tiktok.com/@tiktok/video/7106594312292453675',
      embedUrl: 'https://www.tiktok.com/embed/v2/7106594312292453675',
      title: 'Creator Audio Edit & Beat Sync Showcase',
      author: '@tiktok',
      thumbnailUrl: APP_ASSETS.thumbVertical,
      durationSec: 48,
      source: 'sample',
    },
  ],
};
