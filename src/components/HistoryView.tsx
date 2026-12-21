import { useMemo, useState } from 'react';
import { Check, Copy, Play, Search, Trash2 } from 'lucide-react';
import type { DownloadHistoryItem, Platform } from '../types/media';
import { FacebookLogo, TikTokLogo, YouTubeLogo } from './BrandLogos';

interface HistoryViewProps {
  items: DownloadHistoryItem[];
  onReplay: (item: DownloadHistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onGoToPlatform: (platform: Platform) => void;
}

type FilterValue = 'all' | Platform;

export function HistoryView({
  items,
  onReplay,
  onDelete,
  onClearAll,
  onGoToPlatform,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.platform !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.format.toLowerCase().includes(q) ||
        item.qualityLabel.toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  async function handleCopy(item: DownloadHistoryItem) {
    try {
      await navigator.clipboard.writeText(item.command);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard denial
    }
  }

  function renderIcon(platform: Platform) {
    if (platform === 'youtube') return <YouTubeLogo className="h-4 w-6 shrink-0" />;
    if (platform === 'facebook') return <FacebookLogo className="h-5 w-5 shrink-0" />;
    return <TikTokLogo className="h-5 w-5 shrink-0" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Download History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Replay saved links online, copy format commands, or manage your queue.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex h-10 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:border-rose-400 hover:text-rose-600 dark:border-white/12 dark:bg-white/6 dark:text-slate-200 dark:hover:border-rose-500/50 dark:hover:text-rose-300 sm:self-auto whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear All
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-white/6">
          {(['all', 'youtube', 'facebook', 'tiktok'] as FilterValue[]).map((value) => {
            const active = filter === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-white/14 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search history..."
            aria-label="Search download history"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 dark:border-white/10 dark:bg-white/6 dark:text-white dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* List or Empty state */}
      {filtered.length === 0 ? (
        <div className="neon-card-glow flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-16 text-center dark:bg-[#0D111C]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {items.length === 0 ? 'No saved downloads yet' : 'No matching items found'}
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {items.length === 0
              ? 'Open YouTube, Facebook, or TikTok to play a video online and click Download to add it here.'
              : 'Try changing the platform filter or clearing your search text.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={() => onGoToPlatform('youtube')}
              className="neon-btn-primary mt-6 inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white cursor-pointer"
            >
              Open YouTube Section
            </button>
          )}
        </div>
      ) : (
        <div className="neon-card-glow divide-y divide-slate-200/80 overflow-hidden rounded-2xl bg-white dark:divide-white/8 dark:bg-[#0D111C]">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col gap-4 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-white/[0.03]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/6">
                  {renderIcon(item.platform)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="capitalize">{item.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono uppercase">{item.format}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.qualityLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.estimatedSize}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(item.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onReplay(item)}
                  aria-label={`Play '${item.title}' online`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-cyan-500/12 px-3 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  aria-label={`Copy command for '${item.title}'`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-cyan-400 hover:text-cyan-700 dark:border-white/10 dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
                >
                  {copiedId === item.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label={`Remove '${item.title}'`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-400 hover:text-rose-600 dark:border-white/10 dark:text-slate-400 dark:hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
