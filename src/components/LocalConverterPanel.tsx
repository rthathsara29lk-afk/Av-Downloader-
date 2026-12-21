import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Download, FileAudio, FileVideo, Loader2, Upload } from 'lucide-react';
import type { MediaFormat } from '../types/media';
import { formatOptionsByFormat } from '../utils/media';

interface LocalConverterPanelProps {
  authToken: string;
  onAuthExpired: () => void;
}

export function LocalConverterPanel({ authToken, onAuthExpired }: LocalConverterPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [format, setFormat] = useState<MediaFormat>('mp3');
  const [qualityId, setQualityId] = useState('320k');
  const [dragging, setDragging] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const qualities = formatOptionsByFormat(format);
  const activeQuality = qualities.find((q) => q.id === qualityId) ?? qualities[0];

  function handleFormatChange(nextFormat: MediaFormat) {
    setFormat(nextFormat);
    setQualityId(formatOptionsByFormat(nextFormat)[0].id);
    setSuccessMsg('');
  }

  function handleFilePick(file: File | undefined) {
    if (!file) return;
    setSelectedFile(file);
    setError('');
    setSuccessMsg('');
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    handleFilePick(event.dataTransfer.files?.[0]);
  }

  async function handleConvert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!selectedFile) {
      setError('Select a video or audio file first.');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('format', format);
    formData.append('qualityId', activeQuality.id);

    setConverting(true);
    try {
      const response = await fetch('/api/media/convert', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        body: formData,
      });

      if (response.status === 401) {
        onAuthExpired();
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error || 'Conversion failed.');
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const outputName = match?.[1] || `converted.${format}`;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = outputName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      setSuccessMsg(`Converted and downloaded ${outputName} (${format.toUpperCase()} · ${activeQuality.label}).`);
    } catch {
      setError('Unable to reach the conversion server.');
    } finally {
      setConverting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Local Media Converter
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
          Upload any audio or video file (up to 80 MB) and convert it directly into MP4, MP3, or
          WAV at your chosen quality.
        </p>
      </div>

      <form
        onSubmit={handleConvert}
        className="neon-card-glow grid grid-cols-1 gap-6 rounded-2xl bg-white p-6 dark:bg-[#0D111C] lg:grid-cols-12"
      >
        {/* Drop zone */}
        <div className="lg:col-span-7">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              dragging
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-slate-300 bg-slate-50/70 dark:border-white/15 dark:bg-white/4'
            }`}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 via-violet-500/20 to-pink-500/20 text-cyan-600 dark:text-cyan-300">
              <Upload className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
              {selectedFile ? selectedFile.name : 'Drop your video or audio file here'}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {selectedFile
                ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to convert`
                : 'Supports MP4, MOV, MKV, WebM, AVI, MP3, WAV, M4A, AAC, FLAC, OGG'}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,audio/*,.mkv,.flac,.ogg,.m4a"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
              className="sr-only"
              aria-label="Select media file to convert"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:border-cyan-400 hover:text-cyan-700 dark:border-white/15 dark:bg-white/8 dark:text-white dark:hover:border-cyan-400/60 cursor-pointer"
            >
              {selectedFile ? 'Choose Another File' : 'Browse Files'}
            </button>
          </div>
        </div>

        {/* Options */}
        <div className="flex flex-col justify-between gap-5 lg:col-span-5">
          <div className="space-y-5">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Target Format
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['mp4', 'mp3', 'wav'] as MediaFormat[]).map((fmt) => {
                  const active = format === fmt;
                  const Icon = fmt === 'mp4' ? FileVideo : FileAudio;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleFormatChange(fmt)}
                      aria-pressed={active}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:border-cyan-400 dark:text-cyan-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {fmt.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="convert-quality"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Output Quality
              </label>
              <select
                id="convert-quality"
                value={activeQuality.id}
                onChange={(e) => setQualityId(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/25 dark:border-white/12 dark:bg-white/6 dark:text-white dark:focus:border-cyan-400 dark:focus:bg-[#121829]"
              >
                {qualities.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} — {opt.detail}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/12 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-200"
              >
                {successMsg}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={converting || !selectedFile}
            className="neon-btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-55 cursor-pointer"
          >
            {converting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {converting ? 'Converting...' : `Convert & Download ${format.toUpperCase()}`}
          </button>
        </div>
      </form>
    </div>
  );
}
