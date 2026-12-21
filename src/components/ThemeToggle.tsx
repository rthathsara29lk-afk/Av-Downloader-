import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/media';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  compact?: boolean;
  size?: 'default' | 'sm';
}

export function ThemeToggle({
  theme,
  onToggle,
  compact = false,
  size = 'default',
}: ThemeToggleProps) {
  const isDark = theme === 'dark';
  const isSmall = size === 'sm';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to white mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to white mode' : 'Switch to dark mode'}
      className={`inline-flex items-center border border-slate-200 bg-white/90 font-medium text-slate-800 shadow-sm transition-all duration-150 hover:border-cyan-400 hover:text-cyan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 dark:border-white/12 dark:bg-white/6 dark:text-slate-100 dark:hover:border-cyan-400/60 dark:hover:bg-white/10 dark:hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer ${
        isSmall
          ? 'h-8 gap-1.5 rounded-lg px-2.5 text-xs'
          : 'h-10 gap-2 rounded-xl px-3 text-sm'
      }`}
    >
      <Moon
        className={`${isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-violet-600 dark:text-cyan-300`}
        aria-hidden="true"
      />
      {!compact && (
        <span className="inline-flex items-center gap-1">
          {isDark ? 'Dark' : 'Light'}
          <Sun
            className={`${isSmall ? 'h-3 w-3' : 'h-3.5 w-3.5'} ${
              isDark ? 'text-slate-400' : 'text-amber-500'
            }`}
            aria-hidden="true"
          />
        </span>
      )}
    </button>
  );
}
