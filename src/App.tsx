import { useEffect, useState } from 'react';
import { AudioLyricsPage } from './components/AudioLyricsPage';
import { ContactAvoxxPage } from './components/ContactAvoxxPage';
import { FingerprintModal } from './components/FingerprintModal';
import { Header } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { LocalConverterPanel } from './components/LocalConverterPanel';
import { LoginPage } from './components/LoginPage';
import { MediaWorkspace } from './components/MediaWorkspace';
import { NeonBackground } from './components/NeonBackground';
import { TelegramLogo } from './components/BrandLogos';
import type {
  DownloadHistoryItem,
  MediaMetadata,
  NavSection,
  Platform,
  ThemeMode,
} from './types/media';
import { isValidHistoryItem } from './utils/media';

const HISTORY_STORAGE_KEY = 'av_downloader_history_v1';
const THEME_STORAGE_KEY = 'av_theme';

function loadInitialTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function loadHistory(): DownloadHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryItem);
  } catch {
    return [];
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  // Session token stays strictly in React memory (never persisted to localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('youtube');
  const [replayMedia, setReplayMedia] = useState<MediaMetadata | null>(null);
  const [fingerprintOpen, setFingerprintOpen] = useState(false);
  const [history, setHistory] = useState<DownloadHistoryItem[]>(loadHistory);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage failures
    }
  }, [history]);

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  function handleAuthenticated(token: string) {
    setAuthToken(token);
  }

  async function handleLogout() {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setReplayMedia(null);
  }

  function handleAddHistory(item: DownloadHistoryItem) {
    setHistory((prev) => [item, ...prev].slice(0, 50));
  }

  function handleDeleteHistory(id: string) {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }

  function handleReplay(item: DownloadHistoryItem) {
    setReplayMedia({
      platform: item.platform,
      videoId: null,
      url: item.url,
      embedUrl: item.embedUrl,
      title: item.title,
      author: item.author,
      thumbnailUrl: item.thumbnailUrl,
      durationSec: item.platform === 'tiktok' ? 45 : 180,
      source: 'fallback',
    });
    setActiveSection(item.platform);
  }

  function handleSelectSection(section: NavSection) {
    if (section !== activeSection) {
      setReplayMedia(null);
    }
    setActiveSection(section);
  }

  if (!authToken) {
    return (
      <LoginPage
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onAuthenticated={(token) => handleAuthenticated(token)}
      />
    );
  }

  const activePlatform: Platform | null =
    activeSection === 'youtube' ||
    activeSection === 'facebook' ||
    activeSection === 'tiktok'
      ? activeSection
      : null;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-[#07090F] dark:text-slate-100 neon-aura-bg">
      <NeonBackground />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          historyCount={history.length}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenFingerprint={() => setFingerprintOpen(true)}
          onLogout={handleLogout}
        />

        {/* Persistent developer credit strip shown on every page */}
        <div className="border-b border-slate-200/70 bg-white/60 backdrop-blur-md dark:border-white/6 dark:bg-[#07090F]/55">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Developer:{' '}
              <span className="font-display font-bold neon-gradient-text">Avoxx</span>
              <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                AV DOWNLOADER Studio
              </span>
            </span>
            <button
              type="button"
              onClick={() => handleSelectSection('contact')}
              className="inline-flex items-center gap-1.5 font-semibold text-cyan-700 hover:underline dark:text-cyan-300 whitespace-nowrap cursor-pointer"
            >
              <TelegramLogo className="h-3.5 w-3.5" />
              Contact Avoxx
            </button>
          </div>
        </div>

        <main
          className={
            activeSection === 'contact'
              ? 'flex-1 w-full'
              : 'mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8'
          }
        >
          {activePlatform && (
            <MediaWorkspace
              platform={activePlatform}
              authToken={authToken}
              initialMedia={replayMedia}
              onAddHistory={handleAddHistory}
              onSwitchToConvert={() => setActiveSection('convert')}
              onAuthExpired={() => setAuthToken(null)}
            />
          )}

          {activeSection === 'audio' && (
            <AudioLyricsPage
              authToken={authToken}
              onAuthExpired={() => setAuthToken(null)}
            />
          )}

          {activeSection === 'convert' && (
            <LocalConverterPanel
              authToken={authToken}
              onAuthExpired={() => setAuthToken(null)}
            />
          )}

          {activeSection === 'history' && (
            <HistoryView
              items={history}
              onReplay={handleReplay}
              onDelete={handleDeleteHistory}
              onClearAll={() => setHistory([])}
              onGoToPlatform={(platform) => setActiveSection(platform)}
            />
          )}

          {activeSection === 'contact' && (
            <ContactAvoxxPage
              authToken={authToken}
              onAuthExpired={() => setAuthToken(null)}
            />
          )}
        </main>

        <footer className="border-t border-slate-200/80 bg-white/70 py-6 backdrop-blur-md dark:border-white/8 dark:bg-[#07090F]/80">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm sm:flex-row sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-center gap-2 text-slate-600 dark:text-slate-400">
              <span className="font-display font-semibold text-slate-900 dark:text-white">
                AV DOWNLOADER
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Developer: <strong className="font-semibold text-slate-900 dark:text-white">Avoxx</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>YouTube · Facebook · TikTok · Audio Player</span>
            </div>

            <button
              type="button"
              onClick={() => handleSelectSection('contact')}
              className="neon-btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <TelegramLogo className="h-4 w-4" />
              Contact Avoxx
            </button>
          </div>
        </footer>
      </div>

      <FingerprintModal
        open={fingerprintOpen}
        authToken={authToken}
        onClose={() => setFingerprintOpen(false)}
        onAuthExpired={() => {
          setFingerprintOpen(false);
          setAuthToken(null);
        }}
      />
    </div>
  );
}
