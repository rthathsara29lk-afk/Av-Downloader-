import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileAudio,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Send,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { APP_ASSETS } from '../data/samples';
import type { SavedSong } from '../types/media';
import {
  findActiveLyricIndex,
  formatTimestampTag,
  isValidSavedSong,
  parseLyrics,
} from '../utils/lyrics';
import { formatDuration, parseMediaUrl } from '../utils/media';
import { YouTubeLogo } from './BrandLogos';

const SONGS_STORAGE_KEY = 'av_downloader_songs_v1';

interface AudioLyricsPageProps {
  authToken: string;
  onAuthExpired: () => void;
}

interface FeaturedYouTubeTrack {
  videoId: string;
  title: string;
  artist: string;
  durationSec: number;
  url: string;
  embedUrl: string;
  coverUrl: string;
}

interface SavedYouTubeLyricRecord {
  videoId: string;
  title: string;
  artist: string;
  lyrics: string;
  submittedBy: string;
  updatedAt: string;
}

const FEATURED_YOUTUBE_TRACKS: FeaturedYouTubeTrack[] = [
  {
    videoId: 'K4DyBUG242c',
    title: 'On & On (feat. Daniel Levi)',
    artist: 'Cartoon, Jéja · NCS',
    durationSec: 208,
    url: 'https://www.youtube.com/watch?v=K4DyBUG242c',
    embedUrl: 'https://www.youtube-nocookie.com/embed/K4DyBUG242c?rel=0&modestbranding=1',
    coverUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
  },
  {
    videoId: 'TW9d8vYrVFQ',
    title: 'Sky High',
    artist: 'Elektronomia · NCS',
    durationSec: 238,
    url: 'https://www.youtube.com/watch?v=TW9d8vYrVFQ',
    embedUrl: 'https://www.youtube-nocookie.com/embed/TW9d8vYrVFQ?rel=0&modestbranding=1',
    coverUrl: 'https://i.ytimg.com/vi/TW9d8vYrVFQ/hqdefault.jpg',
  },
  {
    videoId: '3nQNiWdeH2Q',
    title: 'Heroes Tonight (feat. Johnning)',
    artist: 'Janji · NCS',
    durationSec: 208,
    url: 'https://www.youtube.com/watch?v=3nQNiWdeH2Q',
    embedUrl: 'https://www.youtube-nocookie.com/embed/3nQNiWdeH2Q?rel=0&modestbranding=1',
    coverUrl: 'https://i.ytimg.com/vi/3nQNiWdeH2Q/hqdefault.jpg',
  },
  {
    videoId: 'J2X5mJ3HDYE',
    title: 'Invincible',
    artist: 'DEAF KEV · NCS',
    durationSec: 273,
    url: 'https://www.youtube.com/watch?v=J2X5mJ3HDYE',
    embedUrl: 'https://www.youtube-nocookie.com/embed/J2X5mJ3HDYE?rel=0&modestbranding=1',
    coverUrl: 'https://i.ytimg.com/vi/J2X5mJ3HDYE/hqdefault.jpg',
  },
];

const DEFAULT_SONGS: SavedSong[] = [
  {
    id: 'demo-neon-horizon',
    title: 'Neon Horizon (Ambient Mix)',
    artist: 'Avoxx Sound Lab',
    durationSec: 42,
    coverUrl: APP_ASSETS.thumbMusic,
    isDemo: true,
    bpm: 92,
    baseFreq: 220,
    createdAt: '2026-12-20T00:00:00.000Z',
    lyrics: `[00:00] Soft lights flicker across the obsidian glass
[00:06] Cyan waves rise as the midnight shadows pass
[00:12] Turn up the sound, let the stereo glow
[00:18] Every single beat takes the rhythm slow
[00:24] Violet skies echo over quiet city rain
[00:30] Hold the melody close till the morning light again
[00:36] Built for the dreamers — Avoxx neon sound`,
  },
  {
    id: 'demo-midnight-pulse',
    title: 'Midnight Pulse (Lo-Fi Synth)',
    artist: 'Avoxx Beats',
    durationSec: 36,
    coverUrl: APP_ASSETS.thumbCity,
    isDemo: true,
    bpm: 84,
    baseFreq: 196,
    createdAt: '2026-12-20T00:00:00.000Z',
    lyrics: `[00:00] Reflections shimmer wide on the harbor line
[00:08] Pink and electric blue start to intertwine
[00:16] Close your eyes, drift inside the bassline hum
[00:24] Counting down the stars till the morning comes
[00:30] Stay tuned to the wave — pure audio space`,
  },
];

function loadSavedSongs(): SavedSong[] {
  try {
    const raw = localStorage.getItem(SONGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SONGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SONGS;
    const valid = parsed.filter(isValidSavedSong);
    return valid.length > 0 ? valid : DEFAULT_SONGS;
  } catch {
    return DEFAULT_SONGS;
  }
}

export function AudioLyricsPage({ authToken, onAuthExpired }: AudioLyricsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const synthCtxRef = useRef<AudioContext | null>(null);
  const synthGainRef = useRef<GainNode | null>(null);
  const synthIntervalRef = useRef<number | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const customAudioUrlsRef = useRef<Record<string, string>>({});

  // Default to YouTube Music Player & Lyrics so it's immediately visible
  const [sourceMode, setSourceMode] = useState<'youtube' | 'library'>('youtube');

  // YouTube Music player state (default verified embeddable NCS track)
  const initialTrack = FEATURED_YOUTUBE_TRACKS[0];
  const [ytUrlInput, setYtUrlInput] = useState(initialTrack.url);
  const [ytVideoId, setYtVideoId] = useState(initialTrack.videoId);
  const [ytEmbedUrl, setYtEmbedUrl] = useState(initialTrack.embedUrl);
  const [ytTitle, setYtTitle] = useState(initialTrack.title);
  const [ytArtist, setYtArtist] = useState(initialTrack.artist);
  const [ytDraftTitle, setYtDraftTitle] = useState(initialTrack.title);
  const [ytDraftArtist, setYtDraftArtist] = useState(initialTrack.artist);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState('');
  const [ytLyricsInput, setYtLyricsInput] = useState('');
  const [ytLyricsSaved, setYtLyricsSaved] = useState('');
  const [ytLyricTab, setYtLyricTab] = useState<'write' | 'view'>('write');
  const [ytSending, setYtSending] = useState(false);
  const [ytStatusMsg, setYtStatusMsg] = useState('');
  const [savedYtLyrics, setSavedYtLyrics] = useState<SavedYouTubeLyricRecord[]>([]);

  // Local Audio-Only Library state
  const [songs, setSongs] = useState<SavedSong[]>(loadSavedSongs);
  const [selectedSongId, setSelectedSongId] = useState<string>(() => loadSavedSongs()[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.75);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [lyricFontScale, setLyricFontScale] = useState<'base' | 'lg' | 'xl'>('lg');

  // Local Lyrics & Song Editor state
  const [editorMode, setEditorMode] = useState<'view' | 'edit' | 'add'>('view');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftArtist, setDraftArtist] = useState('');
  const [draftLyrics, setDraftLyrics] = useState('');
  const [editorMessage, setEditorMessage] = useState('');
  const [editorError, setEditorError] = useState('');

  const activeSong = songs.find((s) => s.id === selectedSongId) ?? songs[0];
  const activeAudioUrl = customAudioUrlsRef.current[activeSong.id] ?? null;

  const displayedLyricsRaw = sourceMode === 'youtube' ? ytLyricsSaved : activeSong.lyrics;
  const parsedLyrics = useMemo(() => parseLyrics(displayedLyricsRaw), [displayedLyricsRaw]);
  const activeLyricIndex = useMemo(
    () => (sourceMode === 'library' ? findActiveLyricIndex(parsedLyrics, currentTime) : -1),
    [sourceMode, parsedLyrics, currentTime]
  );

  useEffect(() => {
    try {
      localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify(songs));
    } catch {
      // Ignore storage quota issues
    }
  }, [songs]);

  const fetchAllSavedYouTubeLyrics = useCallback(async () => {
    try {
      const res = await fetch('/api/lyrics/youtube', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { lyrics?: SavedYouTubeLyricRecord[] };
      if (Array.isArray(data.lyrics)) {
        setSavedYtLyrics(data.lyrics);
      }
    } catch {
      // Ignore transient offline errors
    }
  }, [authToken, onAuthExpired]);

  useEffect(() => {
    fetchAllSavedYouTubeLyrics();
  }, [fetchAllSavedYouTubeLyrics]);

  // Fetch saved server lyrics for the active YouTube track
  useEffect(() => {
    if (!ytVideoId) return;
    let cancelled = false;
    async function loadTrackLyrics() {
      try {
        const res = await fetch(`/api/lyrics/youtube/${encodeURIComponent(ytVideoId)}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          onAuthExpired();
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          lyric?: SavedYouTubeLyricRecord | null;
        };
        if (cancelled) return;
        if (data.lyric) {
          setYtLyricsSaved(data.lyric.lyrics);
          setYtLyricsInput(data.lyric.lyrics);
          setYtDraftTitle(data.lyric.title || ytTitle);
          setYtDraftArtist(data.lyric.artist || ytArtist);
          setYtLyricTab('view');
        } else {
          setYtLyricsSaved('');
          setYtLyricsInput('');
          setYtDraftTitle(ytTitle);
          setYtDraftArtist(ytArtist);
          setYtLyricTab('write');
        }
      } catch {
        // Ignore offline errors
      }
    }
    loadTrackLyrics();
    return () => {
      cancelled = true;
    };
  }, [ytVideoId, ytTitle, ytArtist, authToken, onAuthExpired]);

  function stopSynth() {
    if (synthIntervalRef.current !== null) {
      window.clearInterval(synthIntervalRef.current);
      synthIntervalRef.current = null;
    }
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (synthCtxRef.current) {
      synthCtxRef.current.close().catch(() => {});
      synthCtxRef.current = null;
      synthGainRef.current = null;
    }
  }

  function startSynthPlayback(song: SavedSong, startFromSec: number) {
    stopSynth();
    setCurrentTime(startFromSec);

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = muted ? 0 : volume * 0.14;
        master.connect(ctx.destination);
        synthCtxRef.current = ctx;
        synthGainRef.current = master;

        const base = song.baseFreq || 220;
        const chordScale = [1, 1.2, 1.5, 1.8];
        let step = 0;

        const triggerNote = () => {
          if (!synthCtxRef.current || !synthGainRef.current) return;
          const now = synthCtxRef.current.currentTime;
          const osc = synthCtxRef.current.createOscillator();
          const noteGain = synthCtxRef.current.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base * chordScale[step % chordScale.length], now);
          noteGain.gain.setValueAtTime(0.0001, now);
          noteGain.gain.exponentialRampToValueAtTime(0.35, now + 0.18);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
          osc.connect(noteGain);
          noteGain.connect(synthGainRef.current);
          osc.start(now);
          osc.stop(now + 1.5);
          step += 1;
        };

        triggerNote();
        synthIntervalRef.current = window.setInterval(triggerNote, 1500);
      }
    } catch {
      // Visual timer still runs if AudioContext is restricted
    }

    const duration = Math.max(10, song.durationSec);
    synthTimerRef.current = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25;
        if (next >= duration) {
          if (loop) return 0;
          stopSynth();
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
    }, 250);
  }

  useEffect(() => {
    const effective = muted ? 0 : volume;
    if (audioElRef.current) {
      audioElRef.current.volume = effective;
      audioElRef.current.loop = loop;
    }
    if (synthGainRef.current) {
      synthGainRef.current.gain.value = effective * 0.14;
    }
  }, [volume, muted, loop]);

  useEffect(() => {
    const urls = customAudioUrlsRef.current;
    return () => {
      stopSynth();
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function selectFeaturedYouTubeTrack(track: FeaturedYouTubeTrack) {
    stopSynth();
    setIsPlaying(false);
    setSourceMode('youtube');
    setYtError('');
    setYtStatusMsg('');
    setYtUrlInput(track.url);
    setYtVideoId(track.videoId);
    setYtEmbedUrl(track.embedUrl);
    setYtTitle(track.title);
    setYtArtist(track.artist);
    setYtDraftTitle(track.title);
    setYtDraftArtist(track.artist);
  }

  function selectSavedYouTubeRecord(record: SavedYouTubeLyricRecord) {
    stopSynth();
    setIsPlaying(false);
    setSourceMode('youtube');
    setYtError('');
    setYtStatusMsg('');
    const watchUrl = `https://www.youtube.com/watch?v=${record.videoId}`;
    setYtUrlInput(watchUrl);
    setYtVideoId(record.videoId);
    setYtEmbedUrl(`https://www.youtube-nocookie.com/embed/${record.videoId}?rel=0&modestbranding=1`);
    setYtTitle(record.title);
    setYtArtist(record.artist);
    setYtDraftTitle(record.title);
    setYtDraftArtist(record.artist);
    setYtLyricsSaved(record.lyrics);
    setYtLyricsInput(record.lyrics);
    setYtLyricTab('view');
  }

  async function handleLoadYouTubeMusic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setYtError('');
    setYtStatusMsg('');

    const parsed = parseMediaUrl(ytUrlInput, 'youtube');
    if (!parsed || !parsed.videoId || !parsed.embedUrl) {
      setYtError('Paste a valid YouTube or YouTube Music URL (youtube.com, music.youtube.com, or youtu.be).');
      return;
    }

    stopSynth();
    setIsPlaying(false);
    setSourceMode('youtube');
    setYtLoading(true);
    setYtVideoId(parsed.videoId);
    setYtEmbedUrl(parsed.embedUrl);

    try {
      const response = await fetch('/api/media/inspect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ url: parsed.canonicalUrl, platform: 'youtube' }),
      });

      if (response.status === 401) {
        onAuthExpired();
        return;
      }

      if (response.ok) {
        const data = (await response.json()) as { title?: string; author?: string };
        const resolvedTitle = data.title || 'YouTube Music Track';
        const resolvedArtist = data.author || 'YouTube Artist';
        setYtTitle(resolvedTitle);
        setYtArtist(resolvedArtist);
        setYtDraftTitle(resolvedTitle);
        setYtDraftArtist(resolvedArtist);
      }
    } catch {
      setYtTitle('YouTube Music Track');
      setYtArtist('YouTube Artist');
      setYtDraftTitle('YouTube Music Track');
      setYtDraftArtist('YouTube Artist');
    } finally {
      setYtLoading(false);
    }
  }

  async function handleSendYouTubeLyrics(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setYtError('');
    setYtStatusMsg('');

    const text = ytLyricsInput.trim();
    if (!text) {
      setYtError('Type or paste song lyrics before clicking Send & Save Lyrics.');
      return;
    }

    const cleanTitle = ytDraftTitle.trim() || ytTitle || 'YouTube Music Track';
    const cleanArtist = ytDraftArtist.trim() || ytArtist || 'YouTube Artist';

    setYtSending(true);
    try {
      const res = await fetch('/api/lyrics/youtube', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          videoId: ytVideoId,
          title: cleanTitle,
          artist: cleanArtist,
          lyrics: text,
        }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const data = (await res.json()) as { error?: string; lyric?: SavedYouTubeLyricRecord };
      if (!res.ok) {
        setYtError(data.error || 'Could not save lyrics for this YouTube song.');
        return;
      }

      setYtTitle(cleanTitle);
      setYtArtist(cleanArtist);
      setYtLyricsSaved(text);
      setYtLyricTab('view');
      setYtStatusMsg(`Lyrics saved for "${cleanTitle}"!`);

      // Mirror to local Song Library
      setSongs((prev) => {
        const existingIdx = prev.findIndex((s) => s.id === `yt-${ytVideoId}`);
        const entry: SavedSong = {
          id: `yt-${ytVideoId}`,
          title: cleanTitle,
          artist: cleanArtist,
          durationSec: 180,
          lyrics: text,
          coverUrl: `https://i.ytimg.com/vi/${ytVideoId}/hqdefault.jpg`,
          createdAt: new Date().toISOString(),
        };
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = entry;
          return next;
        }
        return [entry, ...prev];
      });

      await fetchAllSavedYouTubeLyrics();
    } catch {
      setYtError('Unable to reach server to save lyrics. Please try again.');
    } finally {
      setYtSending(false);
    }
  }

  function handleTogglePlay() {
    if (activeAudioUrl && audioElRef.current) {
      stopSynth();
      if (isPlaying) {
        audioElRef.current.pause();
        setIsPlaying(false);
      } else {
        audioElRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    if (isPlaying) {
      stopSynth();
      setIsPlaying(false);
    } else {
      const startAt = currentTime >= activeSong.durationSec ? 0 : currentTime;
      setIsPlaying(true);
      startSynthPlayback(activeSong, startAt);
    }
  }

  function handleSelectSong(song: SavedSong) {
    stopSynth();
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    setIsPlaying(false);
    setSourceMode('library');
    setSelectedSongId(song.id);
    setCurrentTime(0);
    setEditorMessage('');
    setEditorError('');
    if (editorMode === 'edit') {
      setDraftTitle(song.title);
      setDraftArtist(song.artist);
      setDraftLyrics(song.lyrics);
    }
  }

  function handleSkip(direction: -1 | 1) {
    const idx = songs.findIndex((s) => s.id === activeSong.id);
    const nextIdx = (idx + direction + songs.length) % songs.length;
    handleSelectSong(songs[nextIdx]);
  }

  function handleSeek(nextSec: number) {
    setCurrentTime(nextSec);
    if (activeAudioUrl && audioElRef.current) {
      audioElRef.current.currentTime = nextSec;
    }
  }

  function handleUploadAudio(file: File | undefined) {
    if (!file) return;
    stopSynth();
    setIsPlaying(false);
    setSourceMode('library');

    const objectUrl = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const id = `local-${Date.now()}`;
    customAudioUrlsRef.current[id] = objectUrl;

    const newSong: SavedSong = {
      id,
      title: cleanTitle || 'Uploaded Audio Track',
      artist: 'Local Audio File',
      durationSec: 180,
      coverUrl: APP_ASSETS.thumbVertical,
      lyrics: '',
      createdAt: new Date().toISOString(),
    };

    setSongs((prev) => [newSong, ...prev]);
    setSelectedSongId(id);
    setCurrentTime(0);
    setDraftTitle(newSong.title);
    setDraftArtist(newSong.artist);
    setDraftLyrics('');
    setEditorMode('edit');
    setEditorMessage('Audio loaded! Add lyrics below and click Save Lyrics.');
  }

  function handleOpenAddMode() {
    setSourceMode('library');
    setDraftTitle('');
    setDraftArtist('');
    setDraftLyrics('');
    setEditorError('');
    setEditorMessage('');
    setEditorMode('add');
  }

  function handleOpenEditMode() {
    setSourceMode('library');
    setDraftTitle(activeSong.title);
    setDraftArtist(activeSong.artist);
    setDraftLyrics(activeSong.lyrics);
    setEditorError('');
    setEditorMessage('');
    setEditorMode('edit');
  }

  function handleInsertTimestamp() {
    const tag = formatTimestampTag(currentTime);
    setDraftLyrics((prev) => {
      const prefix = prev && !prev.endsWith('\n') ? '\n' : '';
      return `${prev}${prefix}${tag} `;
    });
  }

  function handleSaveLyrics(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEditorError('');
    setEditorMessage('');

    const title = draftTitle.trim();
    const artist = draftArtist.trim() || 'Unknown Artist';
    if (!title) {
      setEditorError('Enter a song title before saving.');
      return;
    }

    if (editorMode === 'add') {
      const newSong: SavedSong = {
        id: `song-${Date.now()}`,
        title,
        artist,
        durationSec: 45,
        lyrics: draftLyrics,
        coverUrl: APP_ASSETS.thumbMusic,
        isDemo: true,
        baseFreq: 246.94,
        createdAt: new Date().toISOString(),
      };
      setSongs((prev) => [newSong, ...prev]);
      setSelectedSongId(newSong.id);
      setCurrentTime(0);
      setEditorMode('view');
      setEditorMessage(`Added "${title}" with lyrics to your song library.`);
    } else {
      setSongs((prev) =>
        prev.map((song) =>
          song.id === activeSong.id ? { ...song, title, artist, lyrics: draftLyrics } : song
        )
      );
      setEditorMode('view');
      setEditorMessage(`Saved updated lyrics for "${title}".`);
    }
  }

  function handleDeleteSong(id: string) {
    if (songs.length <= 1) return;
    if (id === selectedSongId) {
      stopSynth();
      setIsPlaying(false);
    }
    const remaining = songs.filter((s) => s.id !== id);
    setSongs(remaining);
    if (id === selectedSongId) {
      setSelectedSongId(remaining[0].id);
      setCurrentTime(0);
    }
  }

  const lyricSizeClass =
    lyricFontScale === 'xl'
      ? 'text-lg leading-relaxed'
      : lyricFontScale === 'lg'
        ? 'text-base leading-relaxed'
        : 'text-sm leading-relaxed';

  return (
    <div className="space-y-6">
      {/* Hidden native audio element for uploaded local audio files */}
      <audio
        ref={audioElRef}
        src={activeAudioUrl || undefined}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setSongs((prev) =>
              prev.map((s) => (s.id === activeSong.id ? { ...s, durationSec: Math.round(dur) } : s))
            );
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          if (!loop) setIsPlaying(false);
        }}
      />

      {/* Page heading & quick actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500/20 via-violet-500/20 to-cyan-500/25 text-rose-600 ring-1 ring-rose-400/35 dark:text-cyan-300">
            <Music2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Audio Player
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              Play YouTube Music songs or local audio files and send, save, or read lyrics right
              beside the player.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg"
            onChange={(e) => handleUploadAudio(e.target.files?.[0])}
            className="sr-only"
            aria-label="Upload audio song file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-4 text-sm font-semibold text-slate-800 hover:border-cyan-400 hover:text-cyan-700 dark:border-white/15 dark:bg-white/8 dark:text-white dark:hover:border-cyan-400/60 whitespace-nowrap cursor-pointer"
          >
            <FileAudio className="h-4 w-4" aria-hidden="true" />
            Load Audio File
          </button>
          <button
            type="button"
            onClick={handleOpenAddMode}
            className="neon-btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Song
          </button>
        </div>
      </div>

      {/* Prominent Mode Switcher */}
      <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/80 p-1 dark:bg-white/8">
        <button
          type="button"
          onClick={() => {
            stopSynth();
            setIsPlaying(false);
            setSourceMode('youtube');
          }}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            sourceMode === 'youtube'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-white/16 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
          }`}
        >
          <YouTubeLogo className="h-3.5 w-5" />
          YouTube Music Player
        </button>
        <button
          type="button"
          onClick={() => setSourceMode('library')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            sourceMode === 'library'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-white/16 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
          }`}
        >
          <Music2 className="h-3.5 w-3.5" aria-hidden="true" />
          Local Audio Library
        </button>
      </div>

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: YouTube Music Player OR Local Audio Player */}
        <section className="space-y-5 lg:col-span-5">
          {sourceMode === 'youtube' ? (
            <>
              <div className="neon-ring-border neon-card-glow overflow-hidden rounded-2xl bg-white/92 p-5 backdrop-blur-xl dark:bg-[#0D111C]/90 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <YouTubeLogo className="h-5 w-7" />
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      YouTube Music Player
                    </h2>
                  </div>
                  <a
                    href={`https://www.youtube.com/watch?v=${ytVideoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400 whitespace-nowrap"
                  >
                    YouTube
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>

                <form onSubmit={handleLoadYouTubeMusic} className="flex gap-2">
                  <label htmlFor="yt-music-url" className="sr-only">
                    YouTube or YouTube Music URL
                  </label>
                  <input
                    id="yt-music-url"
                    type="url"
                    value={ytUrlInput}
                    onChange={(e) => {
                      setYtUrlInput(e.target.value);
                      if (ytError) setYtError('');
                    }}
                    placeholder="Paste youtube.com or music.youtube.com link..."
                    className="h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-white/12 dark:bg-white/6 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={ytLoading}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500 neon-yt-glow cursor-pointer whitespace-nowrap"
                  >
                    {ytLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    )}
                    Play Song
                  </button>
                </form>

                <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-black aspect-video dark:border-white/10">
                  <iframe
                    key={ytVideoId}
                    src={ytEmbedUrl}
                    title={ytTitle}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>

                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white line-clamp-1">
                    {ytTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {ytArtist} · ID <span className="font-mono">{ytVideoId}</span>
                  </p>
                </div>
              </div>

              {/* Featured YouTube Music Tracks (Verified Embeddable) */}
              <div className="neon-card-glow overflow-hidden rounded-2xl bg-white/92 backdrop-blur-xl dark:bg-[#0D111C]/90">
                <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/8">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <YouTubeLogo className="h-3.5 w-5" />
                    Featured Music Tracks
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Click to play</span>
                </div>
                <div className="divide-y divide-slate-200/70 dark:divide-white/8">
                  {FEATURED_YOUTUBE_TRACKS.map((track) => {
                    const active = track.videoId === ytVideoId;
                    return (
                      <button
                        key={track.videoId}
                        type="button"
                        onClick={() => selectFeaturedYouTubeTrack(track)}
                        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-rose-500/10 dark:bg-rose-500/15'
                            : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <img
                          src={track.coverUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-10 w-14 shrink-0 rounded-lg object-cover bg-slate-900"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {track.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {track.artist} · {formatDuration(track.durationSec)}
                          </p>
                        </div>
                        <Play
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? 'text-rose-500 fill-rose-500'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Saved YouTube Lyrics from Server */}
              {savedYtLyrics.length > 0 && (
                <div className="neon-card-glow overflow-hidden rounded-2xl bg-white/92 backdrop-blur-xl dark:bg-[#0D111C]/90">
                  <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/8">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <ListMusic className="h-4 w-4 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
                      Saved YouTube Lyrics ({savedYtLyrics.length})
                    </div>
                  </div>
                  <div className="max-h-48 divide-y divide-slate-200/70 overflow-y-auto dark:divide-white/8">
                    {savedYtLyrics.map((rec) => (
                      <button
                        key={rec.videoId}
                        type="button"
                        onClick={() => selectSavedYouTubeRecord(rec)}
                        className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                          rec.videoId === ytVideoId
                            ? 'bg-cyan-500/10 dark:bg-cyan-400/12'
                            : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {rec.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {rec.artist}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                          Load
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Local Audio-Only Player Card */}
              <div className="neon-ring-border neon-card-glow overflow-hidden rounded-2xl bg-white/92 p-5 backdrop-blur-xl dark:bg-[#0D111C]/90">
                <div className="flex items-center gap-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl ring-2 ring-cyan-400/45 shadow-lg">
                    <img
                      src={activeSong.coverUrl || APP_ASSETS.thumbMusic}
                      alt={activeSong.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                      Audio-Only Player
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                      {activeSong.title}
                    </h2>
                    <p className="truncate text-sm text-slate-600 dark:text-slate-400">
                      {activeSong.artist}
                    </p>
                  </div>
                </div>

                <div
                  className="mt-5 flex h-12 items-end justify-center gap-1.5 rounded-xl bg-slate-950/92 px-4 py-2.5 dark:bg-black/60"
                  aria-hidden="true"
                >
                  {Array.from({ length: 18 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full bg-gradient-to-t from-cyan-400 via-violet-500 to-pink-500 transition-transform ${
                        isPlaying ? 'eq-bar' : 'scale-y-25 opacity-45'
                      }`}
                      style={{
                        height: '100%',
                        animationDelay: `${(idx % 6) * 0.14}s`,
                        animationDuration: `${0.75 + (idx % 4) * 0.18}s`,
                      }}
                    />
                  ))}
                </div>

                <div className="mt-4">
                  <label htmlFor="audio-seek-range" className="sr-only">
                    Seek playback position
                  </label>
                  <input
                    id="audio-seek-range"
                    type="range"
                    min={0}
                    max={Math.max(1, activeSong.durationSec)}
                    step={0.5}
                    value={Math.min(currentTime, activeSong.durationSec)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer accent-cyan-500"
                  />
                  <div className="mt-1 flex justify-between font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    <span>{formatDuration(currentTime)}</span>
                    <span>{formatDuration(activeSong.durationSec)}</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setLoop((prev) => !prev)}
                    aria-label={loop ? 'Disable repeat' : 'Enable repeat'}
                    aria-pressed={loop}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      loop
                        ? 'bg-cyan-500/18 text-cyan-600 dark:text-cyan-300'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/8'
                    }`}
                  >
                    <Repeat className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSkip(-1)}
                      aria-label="Previous song"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400 dark:border-white/10 dark:bg-white/6 dark:text-slate-200 cursor-pointer"
                    >
                      <SkipBack className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                      className="neon-btn-primary inline-flex h-13 w-13 items-center justify-center rounded-full text-white cursor-pointer"
                    >
                      {isPlaying ? (
                        <Pause className="h-6 w-6 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSkip(1)}
                      aria-label="Next song"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400 dark:border-white/10 dark:bg-white/6 dark:text-slate-200 cursor-pointer"
                    >
                      <SkipForward className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMuted((prev) => !prev)}
                    aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/8 cursor-pointer"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="h-4 w-4 text-rose-500" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Volume</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    aria-label="Audio volume"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setVolume(val);
                      if (val > 0 && muted) setMuted(false);
                    }}
                    className="h-1.5 flex-1 cursor-pointer accent-violet-500"
                  />
                  <span className="w-9 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {Math.round((muted ? 0 : volume) * 100)}%
                  </span>
                </div>
              </div>

              {/* Saved Local Song Library */}
              <div className="neon-card-glow overflow-hidden rounded-2xl bg-white/92 backdrop-blur-xl dark:bg-[#0D111C]/90">
                <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/8">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <ListMusic className="h-4 w-4 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
                    Song Library ({songs.length})
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Click to play</span>
                </div>
                <div className="max-h-56 divide-y divide-slate-200/70 overflow-y-auto dark:divide-white/8">
                  {songs.map((song) => {
                    const selected = song.id === activeSong.id;
                    return (
                      <div
                        key={song.id}
                        className={`flex items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                          selected
                            ? 'bg-cyan-500/10 dark:bg-cyan-400/12'
                            : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSong(song)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {song.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {song.artist} · {formatDuration(song.durationSec)}
                          </p>
                        </button>
                        {songs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSong(song.id)}
                            aria-label={`Delete '${song.title}'`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/12 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right: Lyrics Studio */}
        <section className="neon-card-glow flex flex-col rounded-2xl bg-white/92 p-5 backdrop-blur-xl sm:p-6 dark:bg-[#0D111C]/90 lg:col-span-7">
          {sourceMode === 'youtube' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/8">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    YouTube Song Lyrics
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Read or send lyrics for{' '}
                    <strong className="text-slate-800 dark:text-white">{ytTitle}</strong>.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/6">
                    <button
                      type="button"
                      onClick={() => setYtLyricTab('view')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        ytLyricTab === 'view'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-white/14 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      View Lyrics
                    </button>
                    <button
                      type="button"
                      onClick={() => setYtLyricTab('write')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        ytLyricTab === 'write'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-white/14 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      Send / Edit
                    </button>
                  </div>

                  <div className="hidden items-center gap-0.5 sm:flex">
                    {(['base', 'lg', 'xl'] as const).map((scale, idx) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => setLyricFontScale(scale)}
                        aria-label={`Set lyric text size ${scale}`}
                        className={`rounded-lg px-2 py-1 text-xs font-semibold cursor-pointer ${
                          lyricFontScale === scale
                            ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/8'
                        }`}
                      >
                        {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {ytStatusMsg && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{ytStatusMsg}</span>
                </div>
              )}

              {ytLyricTab === 'view' ? (
                <div className="min-h-[360px] space-y-2.5 overflow-y-auto pr-1">
                  {parsedLyrics.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        No lyrics saved for this track yet
                      </p>
                      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                        Switch to Send / Edit to paste or type lyrics for {ytTitle}.
                      </p>
                      <button
                        type="button"
                        onClick={() => setYtLyricTab('write')}
                        className="neon-btn-primary mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white cursor-pointer"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Send Lyrics Now
                      </button>
                    </div>
                  ) : (
                    parsedLyrics.map((line, i) => (
                      <div
                        key={`${i}-${line.text}`}
                        className="flex items-start gap-3 rounded-xl px-3.5 py-2 text-slate-800 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/[0.04]"
                      >
                        {line.timeSec !== null && (
                          <span className="mt-1 shrink-0 font-mono text-[11px] tabular-nums text-cyan-700 dark:text-cyan-300">
                            {formatTimestampTag(line.timeSec)}
                          </span>
                        )}
                        <span className={lyricSizeClass}>{line.text || '♪'}</span>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <form onSubmit={handleSendYouTubeLyrics} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="yt-song-title"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Song Title
                      </label>
                      <input
                        id="yt-song-title"
                        type="text"
                        value={ytDraftTitle}
                        onChange={(e) => setYtDraftTitle(e.target.value)}
                        placeholder="YouTube song title"
                        className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="yt-song-artist"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Artist
                      </label>
                      <input
                        id="yt-song-artist"
                        type="text"
                        value={ytDraftArtist}
                        onChange={(e) => setYtDraftArtist(e.target.value)}
                        placeholder="Artist or channel name"
                        className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="yt-lyrics-textarea"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Lyrics (plain lines or [mm:ss] timestamps)
                    </label>
                    <textarea
                      id="yt-lyrics-textarea"
                      rows={10}
                      value={ytLyricsInput}
                      onChange={(e) => {
                        setYtLyricsInput(e.target.value);
                        if (ytError) setYtError('');
                      }}
                      placeholder={'Paste or type lyrics for this YouTube song...\n[00:00] First line\n[00:08] Second line'}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                    />
                  </div>

                  {ytError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
                    >
                      {ytError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={ytSending}
                      className="neon-btn-primary inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
                    >
                      {ytSending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      {ytSending ? 'Saving Lyrics...' : 'Send & Save Lyrics'}
                    </button>
                    {parsedLyrics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setYtLyricTab('view')}
                        className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/12 dark:bg-white/6 dark:text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/8">
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/6">
                  <button
                    type="button"
                    onClick={() => setEditorMode('view')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      editorMode === 'view'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-white/14 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Lyrics View
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenEditMode}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      editorMode === 'edit'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-white/14 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Edit Song Lyrics
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddMode}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      editorMode === 'add'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-white/14 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Add New Song
                  </button>
                </div>

                {editorMode === 'view' && (
                  <div className="flex items-center gap-1">
                    {(['base', 'lg', 'xl'] as const).map((scale, idx) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => setLyricFontScale(scale)}
                        aria-label={`Set lyric text size ${scale}`}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          lyricFontScale === scale
                            ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/8'
                        }`}
                      >
                        {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {editorMessage && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
                >
                  {editorMessage}
                </div>
              )}

              {editorMode === 'view' ? (
                <div className="mt-5 min-h-[360px] space-y-2.5 overflow-y-auto pr-1">
                  {parsedLyrics.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        No lyrics added yet
                      </p>
                      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                        Click Edit Song Lyrics to type or paste lyrics for this track.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenEditMode}
                        className="neon-btn-primary mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white cursor-pointer"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add Lyrics Now
                      </button>
                    </div>
                  ) : (
                    parsedLyrics.map((line, index) => {
                      const isActive = index === activeLyricIndex;
                      return (
                        <button
                          key={`${index}-${line.text}`}
                          type="button"
                          onClick={() => {
                            if (line.timeSec !== null) handleSeek(line.timeSec);
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all ${
                            line.timeSec !== null ? 'cursor-pointer' : 'cursor-default'
                          } ${
                            isActive
                              ? 'bg-gradient-to-r from-cyan-500/15 via-violet-500/15 to-pink-500/10 font-semibold text-slate-950 ring-1 ring-cyan-400/45 dark:text-white'
                              : 'text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          {line.timeSec !== null && (
                            <span className="mt-1 font-mono text-[11px] tabular-nums text-cyan-700 dark:text-cyan-300 shrink-0">
                              {formatTimestampTag(line.timeSec)}
                            </span>
                          )}
                          <span className={lyricSizeClass}>{line.text || '♪'}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveLyrics} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="song-title-input"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Song Title
                      </label>
                      <input
                        id="song-title-input"
                        type="text"
                        value={draftTitle}
                        onChange={(e) => {
                          setDraftTitle(e.target.value);
                          if (editorError) setEditorError('');
                        }}
                        placeholder="e.g., Neon Midnight"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="song-artist-input"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Artist Name
                      </label>
                      <input
                        id="song-artist-input"
                        type="text"
                        value={draftArtist}
                        onChange={(e) => setDraftArtist(e.target.value)}
                        placeholder="e.g., Avoxx"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="song-lyrics-textarea"
                        className="text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Lyrics (plain lines or [mm:ss] synced lines)
                      </label>
                      <button
                        type="button"
                        onClick={handleInsertTimestamp}
                        className="text-xs font-semibold text-cyan-700 hover:underline dark:text-cyan-300 cursor-pointer"
                      >
                        Insert {formatTimestampTag(currentTime)}
                      </button>
                    </div>
                    <textarea
                      id="song-lyrics-textarea"
                      rows={10}
                      value={draftLyrics}
                      onChange={(e) => setDraftLyrics(e.target.value)}
                      placeholder={'[00:00] First line of your song...\n[00:08] Second line with live sync...'}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
                    />
                  </div>

                  {editorError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
                    >
                      {editorError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      className="neon-btn-primary inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold text-white cursor-pointer"
                    >
                      {editorMode === 'add' ? 'Save Song & Lyrics' : 'Save Lyrics'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('view')}
                      className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/12 dark:bg-white/6 dark:text-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
