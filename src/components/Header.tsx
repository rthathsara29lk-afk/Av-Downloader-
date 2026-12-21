import { Fingerprint, LogOut } from 'lucide-react';
import { APP_ASSETS } from '../data/samples';
import type { NavSection, ThemeMode } from '../types/media';
import { TelegramLogo } from './BrandLogos';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  historyCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenFingerprint: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'audio', label: 'Audio Player' },
  { id: 'convert', label: 'Convert' },
  { id: 'history', label: 'History' },
  { id: 'contact', label: 'Contact' },
];

export function Header({
  activeSection,
  onSelectSection,
  historyCount,
  theme,
  onToggleTheme,
  onOpenFingerprint,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-white/8 dark:bg-[#07090F]/82">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('youtube')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg shrink-0 cursor-pointer"
        >
          <img
            src={APP_ASSETS.emblem}
            alt=""
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-lg object-cover ring-1 ring-cyan-400/40"
          />
          <span className="font-display text-lg font-bold tracking-tight neon-gradient-text whitespace-nowrap shrink-0">
            AV DOWNLOADER
          </span>
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-10 rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-cyan-700 bg-cyan-500/10 dark:text-cyan-300 dark:bg-cyan-400/12'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/6 dark:hover:text-white'
                }`}
              >
                {item.label}
                {item.id === 'history' && historyCount > 0 && (
                  <span className="ml-1.5 font-mono text-xs tabular-nums opacity-75">
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + theme toggle + fingerprint + logout */}
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
          <button
            type="button"
            onClick={onOpenFingerprint}
            aria-label="Fingerprint sign-in settings"
            title="Fingerprint sign-in"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-cyan-600 transition-colors hover:border-cyan-400 hover:bg-cyan-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 dark:border-white/12 dark:bg-white/6 dark:text-cyan-300 dark:hover:border-cyan-400/60 shrink-0 cursor-pointer"
          >
            <Fingerprint className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('contact')}
            className="neon-btn-primary hidden sm:inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TelegramLogo className="h-4 w-4" />
            Contact Avoxx
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-rose-400 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 dark:border-white/12 dark:bg-white/6 dark:text-slate-300 dark:hover:border-rose-500/50 dark:hover:text-rose-300 shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/70 px-3 py-2 md:hidden dark:border-white/8"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-9 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-cyan-500/15 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/8'
              }`}
            >
              {item.label}
              {item.id === 'history' && historyCount > 0 ? ` (${historyCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
