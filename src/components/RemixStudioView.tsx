import {
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Plus,
  Share2,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { extractVideoKeyframes, loadImage, renderRemixVideoFrame } from '../lib/videoRenderer';
import {
  ASPECT_DIMENSIONS,
  FILTER_CSS,
  READY_TEMPLATES,
  VISUAL_ASSETS,
  formatTimecode,
  type AccentPreset,
  type AspectRatio,
  type CaptionSegment,
  type FilterPreset,
  type ReadyTemplateVideo,
  type ShareCopyPack,
} from '../types/studio';

interface RemixStudioViewProps {
  creatorHandle: string;
  onUseTemplateAsStoryboard: (template: ReadyTemplateVideo) => void;
  onExportUploadedVideo: (
    videoUrl: string,
    opts: {
      aspectRatio: AspectRatio;
      filterPreset: FilterPreset;
      accentPreset: AccentPreset;
      overlayTop: string;
      overlayBottom: string;
      creatorHandle: string;
      trimStart: number;
      trimEnd: number;
      playbackRate: number;
      segments: CaptionSegment[];
      title: string;
      share: ShareCopyPack;
    }
  ) => Promise<void>;
  isExporting: boolean;
  exportProgress: number;
  onGoShare: () => void;
}

export function RemixStudioView({
  creatorHandle,
  onUseTemplateAsStoryboard,
  onExportUploadedVideo,
  isExporting,
  exportProgress,
  onGoShare,
}: RemixStudioViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackImgRef = useRef<HTMLImageElement | null>(null);

  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string>('');
  const [durationSec, setDurationSec] = useState<number>(15);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(15);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [filterPreset, setFilterPreset] = useState<FilterPreset>('cinematic');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [overlayTop, setOverlayTop] = useState('TONTON SAMPAI AKHIR');
  const [overlayBottom, setOverlayBottom] = useState('Simpan & bagikan ke temanmu');
  const [aiPrompt, setAiPrompt] = useState('');
  const [segments, setSegments] = useState<CaptionSegment[]>([
    { id: 'seg-1', startSec: 0, endSec: 4, text: 'Momen terbaik hari ini' },
    { id: 'seg-2', startSec: 4, endSec: 9, text: 'Edit cepat dengan filter & caption' },
  ]);
  const [sharePack, setSharePack] = useState<ShareCopyPack>(READY_TEMPLATES[0].share);
  const [analysisSummary, setAnalysisSummary] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    void loadImage(VISUAL_ASSETS.desk.src).then((img) => {
      fallbackImgRef.current = img;
    });
  }, []);

  // Revoke object URL on unmount or replace
  useEffect(() => {
    return () => {
      if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
    };
  }, [uploadedUrl]);

  const handleVideoFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('video/')) return;
    if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
    const url = URL.createObjectURL(file);
    setUploadedUrl(url);
    setUploadedName(file.name.replace(/\.[^/.]+$/, ''));
    setIsPlaying(false);
    setCurrentTime(0);
    setAnalysisSummary(null);
    setAnalyzeError(null);
  };

  // Sync canvas live preview
  useEffect(() => {
    let rafId = 0;
    const dims = ASPECT_DIMENSIONS[aspectRatio];

    const renderLoop = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const vid = videoRef.current;
      if (ctx) {
        const t = vid ? vid.currentTime : currentTime;
        const progress =
          trimEnd > trimStart ? (t - trimStart) / (trimEnd - trimStart) : 0;
        const activeSeg = segments.find((s) => t >= s.startSec && t <= s.endSec);

        renderRemixVideoFrame(ctx, dims.width, dims.height, vid, fallbackImgRef.current, {
          filterPreset,
          accentPreset: 'amber',
          overlayTop,
          overlayBottom,
          creatorHandle,
          activeCaption: activeSeg?.text || '',
          progress: Math.min(1, Math.max(0, progress)),
        });
      }
      if (isPlaying) {
        if (vid) {
          setCurrentTime(vid.currentTime);
          if (vid.currentTime >= trimEnd) {
            vid.currentTime = trimStart;
          }
        }
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    renderLoop();
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    aspectRatio,
    filterPreset,
    overlayTop,
    overlayBottom,
    creatorHandle,
    segments,
    trimStart,
    trimEnd,
    currentTime,
    uploadedUrl,
  ]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid || !uploadedUrl) return;
    if (isPlaying) {
      vid.pause();
      setIsPlaying(false);
    } else {
      if (vid.currentTime < trimStart || vid.currentTime >= trimEnd) {
        vid.currentTime = trimStart;
      }
      vid.playbackRate = playbackRate;
      void vid.play();
      setIsPlaying(true);
    }
  };

  const handleAnalyzeWithAI = async () => {
    if (!uploadedUrl || isAnalyzing) return;
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      const { frames, durationSec: dur } = await extractVideoKeyframes(uploadedUrl, 3);
      const res = await fetch('/api/studio/analyze-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frames,
          durationSec: dur,
          prompt: aiPrompt,
          creatorHandle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menganalisis video.');

      if (data.overlayTop) setOverlayTop(data.overlayTop);
      if (data.overlayBottom) setOverlayBottom(data.overlayBottom);
      if (data.recommendedFilter && FILTER_CSS[data.recommendedFilter as FilterPreset]) {
        setFilterPreset(data.recommendedFilter as FilterPreset);
      }
      if (Array.isArray(data.segments) && data.segments.length > 0) {
        setSegments(
          data.segments.map((s: { startSec: number; endSec: number; text: string }, i: number) => ({
            id: `ai-seg-${Date.now()}-${i}`,
            startSec: Number(s.startSec) || 0,
            endSec: Number(s.endSec) || dur,
            text: String(s.text || ''),
          }))
        );
      }
      if (data.share) setSharePack(data.share);
      setAnalysisSummary(data.summary || data.hook || 'Analisis selesai diterapkan.');
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Gagal menganalisis video.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const dims = ASPECT_DIMENSIONS[aspectRatio];
  const frameClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[500px] w-auto max-w-full'
      : aspectRatio === '1:1'
      ? 'aspect-square max-h-[440px] w-auto max-w-full'
      : 'aspect-video w-full max-h-[420px]';

  return (
    <div className="flex flex-col gap-8">
      {/* Top Upload & Remix Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Upload / Source & AI Analysis */}
        <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#13171D] p-5 lg:col-span-4">
          <div>
            <h1 className="font-display text-xl font-semibold tracking-tight text-white">
              Edit & Remix Video
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-neutral-400">
              Unggah video milikmu atau pilih template video siap pakai di bawah. Tambahkan filter, teks, potong durasi, dan buat caption otomatis.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            className="hidden"
            onChange={(e) => handleVideoFile(e.target.files?.[0])}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleVideoFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex min-h-[116px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#F97316] bg-[#F97316]/10 text-white'
                : 'border-white/20 bg-[#0B0D10] text-neutral-300 hover:border-[#F97316]/70 hover:text-white'
            }`}
          >
            <Upload className="h-5 w-5 text-[#F97316]" />
            <span className="text-sm font-semibold">
              {uploadedName ? `Ganti: ${uploadedName}` : 'Unggah Video dari Perangkat'}
            </span>
            <span className="text-xs text-neutral-400">
              Format MP4, WebM, atau MOV · Tarik & lepas file
            </span>
          </button>

          {uploadedUrl && (
            <div className="flex flex-col gap-3 border-t border-white/8 pt-4">
              <label htmlFor="remix-ai-prompt" className="text-xs font-semibold text-neutral-200">
                Instruksi AI untuk Video Ini
              </label>
              <textarea
                id="remix-ai-prompt"
                rows={2}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Contoh: Buatkan hook viral untuk Facebook Reels & subtitle bahasa santai..."
                className="w-full resize-none rounded-lg border border-white/12 bg-[#0B0D10] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-[#F97316] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAnalyzeWithAI()}
                disabled={isAnalyzing}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#F97316] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menganalisis Frame Video...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    <span>Analisis AI & Auto-Caption</span>
                  </>
                )}
              </button>
              {analysisSummary && (
                <p className="text-xs leading-relaxed text-emerald-300">{analysisSummary}</p>
              )}
              {analyzeError && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {analyzeError}
                </p>
              )}
            </div>
          )}

          {/* Trim & Speed */}
          <div className="flex flex-col gap-3 border-t border-white/8 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-neutral-300">
                  Mulai: <span className="font-mono tabular-nums">{formatTimecode(trimStart)}</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, durationSec - 1)}
                  step={0.5}
                  value={trimStart}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setTrimStart(Math.min(v, trimEnd - 1));
                    if (videoRef.current) videoRef.current.currentTime = v;
                  }}
                  className="studio-slider"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-neutral-300">
                  Akhir: <span className="font-mono tabular-nums">{formatTimecode(trimEnd)}</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={Math.max(2, durationSec)}
                  step={0.5}
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(Math.max(Number(e.target.value), trimStart + 1))}
                  className="studio-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-300">Filter Grading</label>
                <select
                  value={filterPreset}
                  onChange={(e) => setFilterPreset(e.target.value as FilterPreset)}
                  className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                >
                  {(Object.keys(FILTER_CSS) as FilterPreset[]).map((k) => (
                    <option key={k} value={k}>
                      {FILTER_CSS[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-300">Kecepatan</label>
                <select
                  value={playbackRate}
                  onChange={(e) => {
                    const r = Number(e.target.value);
                    setPlaybackRate(r);
                    if (videoRef.current) videoRef.current.playbackRate = r;
                  }}
                  className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 font-mono text-xs text-white tabular-nums focus:border-[#F97316] focus:outline-none"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1.0x Normal</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2.0x Cepat</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#0B0D10] p-1">
              {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`min-h-[38px] rounded-lg font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                    aspectRatio === ratio
                      ? 'bg-[#1D232C] font-semibold text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Center: Live Remix Monitor */}
        <section className="flex flex-col gap-4 lg:col-span-4">
          {uploadedUrl && (
            <video
              ref={videoRef}
              src={uploadedUrl}
              playsInline
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration || 15;
                setDurationSec(dur);
                setTrimStart(0);
                setTrimEnd(dur);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              className="hidden"
            />
          )}

          <div className="relative flex w-full items-center justify-center rounded-2xl border border-white/10 bg-[#08090C] p-4 sm:p-5">
            <div className={`relative overflow-hidden rounded-xl shadow-2xl ${frameClass}`}>
              <canvas
                ref={canvasRef}
                width={dims.width}
                height={dims.height}
                onClick={togglePlay}
                className="block h-full w-full cursor-pointer"
              />
              {!uploadedUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 p-6 text-center backdrop-blur-[2px]">
                  <Film className="h-7 w-7 text-[#F97316]" />
                  <div className="text-sm font-semibold text-white">
                    Belum ada video diunggah
                  </div>
                  <p className="text-xs leading-relaxed text-neutral-300">
                    Unggah file videomu atau pilih salah satu template siap pakai di bawah.
                  </p>
                </div>
              )}
              {isExporting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-6 text-center backdrop-blur-sm">
                  <Loader2 className="h-8 w-8 animate-spin text-[#F97316]" />
                  <div className="text-sm font-semibold text-white">Mengekspor Video Remix</div>
                  <div className="font-mono text-xs text-neutral-300 tabular-nums">
                    {Math.round(exportProgress * 100)}%
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#13171D] p-3.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!uploadedUrl}
                onClick={togglePlay}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F97316] text-white hover:bg-[#EA580C] disabled:opacity-40 cursor-pointer"
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </button>
              <span className="font-mono text-xs text-neutral-300 tabular-nums">
                {formatTimecode(currentTime)} / {formatTimecode(trimEnd)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!uploadedUrl || isExporting}
                onClick={() =>
                  uploadedUrl &&
                  void onExportUploadedVideo(uploadedUrl, {
                    aspectRatio,
                    filterPreset,
                    accentPreset: 'amber',
                    overlayTop,
                    overlayBottom,
                    creatorHandle,
                    trimStart,
                    trimEnd,
                    playbackRate,
                    segments,
                    title: uploadedName || 'Video Remix Kreator',
                    share: sharePack,
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Remix</span>
              </button>
              <button
                type="button"
                onClick={onGoShare}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-neutral-200 hover:bg-white/8 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Bagikan</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: Overlays & Subtitle Segments */}
        <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#13171D] p-5 lg:col-span-4">
          <h2 className="font-display text-base font-semibold text-white">
            Teks Overlay & Subtitle
          </h2>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-neutral-400">
                Judul Hook (Atas)
              </label>
              <input
                type="text"
                value={overlayTop}
                onChange={(e) => setOverlayTop(e.target.value)}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-sm text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-neutral-400">
                Ajakan / CTA (Bawah)
              </label>
              <input
                type="text"
                value={overlayBottom}
                onChange={(e) => setOverlayBottom(e.target.value)}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-sm text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 border-t border-white/8 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">Segmen Subtitle</span>
              <button
                type="button"
                onClick={() => {
                  const lastEnd = segments.length > 0 ? segments[segments.length - 1].endSec : 0;
                  setSegments([
                    ...segments,
                    {
                      id: `seg-${Date.now()}`,
                      startSec: lastEnd,
                      endSec: Math.min(durationSec, lastEnd + 3),
                      text: 'Teks subtitle baru',
                    },
                  ]);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#F97316] hover:text-[#FB923C] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="flex max-h-[260px] flex-col gap-2.5 overflow-y-auto pr-1 scrollbar-thin">
              {segments.map((seg, i) => (
                <div
                  key={seg.id}
                  className="flex flex-col gap-2 rounded-xl border border-white/8 bg-[#0B0D10] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-neutral-400 tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        value={seg.startSec}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 0;
                          setSegments(segments.map((s, idx) => (idx === i ? { ...s, startSec: v } : s)));
                        }}
                        className="w-14 rounded border border-white/10 bg-[#13171D] px-1.5 py-0.5 text-white"
                      />
                      <span>—</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0.5}
                        value={seg.endSec}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 1;
                          setSegments(segments.map((s, idx) => (idx === i ? { ...s, endSec: v } : s)));
                        }}
                        className="w-14 rounded border border-white/10 bg-[#13171D] px-1.5 py-0.5 text-white"
                      />
                      <span>dtk</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSegments(segments.filter((_, idx) => idx !== i))}
                      aria-label="Hapus segmen"
                      className="text-neutral-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={seg.text}
                    onChange={(e) =>
                      setSegments(
                        segments.map((s, idx) => (idx === i ? { ...s, text: e.target.value } : s))
                      )
                    }
                    className="rounded-lg border border-white/10 bg-[#13171D] px-2.5 py-1.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Ready-to-Use Template Video Library */}
      <section className="flex flex-col gap-4 border-t border-white/8 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Video Template Siap Pakai
            </h2>
            <p className="mt-0.5 text-sm text-neutral-400">
              Belum punya rekaman sendiri? Pilih template di bawah lalu edit teks, warna, suara, dan langsung bagikan.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {READY_TEMPLATES.map((tpl) => {
            const imgSrc = VISUAL_ASSETS[tpl.visualPreset].src;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onUseTemplateAsStoryboard(tpl)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#13171D] text-left transition-colors hover:border-[#F97316]/60 cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0B0D10]">
                  <img
                    src={imgSrc}
                    alt={tpl.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono text-[11px] text-white/90 tabular-nums">
                    <span>{tpl.aspectRatio}</span>
                    <span>{tpl.durationSec}s</span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3.5">
                  <div className="text-[11px] text-neutral-400">{tpl.category}</div>
                  <div className="font-display text-sm font-semibold leading-snug text-white group-hover:text-[#F97316] transition-colors">
                    {tpl.title}
                  </div>
                  <div className="mt-auto pt-2 text-xs font-medium text-neutral-300">
                    Buka di Studio →
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
