import {
  ImagePlus,
  Loader2,
  Mic,
  Plus,
  Share2,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ACCENT_COLORS,
  ASPECT_DIMENSIONS,
  FILTER_CSS,
  PROMPT_STARTERS,
  VISUAL_ASSETS,
  type AccentPreset,
  type AspectRatio,
  type FilterPreset,
  type MotionKind,
  type MusicMood,
  type StudioProject,
  type VideoScene,
  type VisualPreset,
} from '../types/studio';
import { StudioPlayer } from './StudioPlayer';

interface PromptStudioViewProps {
  project: StudioProject;
  onChangeProject: (next: StudioProject) => void;
  onGenerateFromPrompt: (opts: {
    prompt: string;
    style: string;
    aspectRatio: AspectRatio;
    durationSec: number;
  }) => Promise<void>;
  isGenerating: boolean;
  genError: string | null;
  voiceoverBlob: Blob | null;
  onGenerateVoiceover: (voice: string) => Promise<void>;
  isGeneratingVoice: boolean;
  voiceError: string | null;
  onExport: () => void;
  isExporting: boolean;
  exportProgress: number;
  onGoShare: () => void;
}

const STYLE_OPTIONS = [
  'Sinematik Modern',
  'Edukasi Cepat',
  'Storytelling Hangat',
  'Review Produk',
  'Motivasi Enerjik',
];

const MUSIC_OPTIONS: Array<{ value: MusicMood; label: string }> = [
  { value: 'lofi', label: 'Lo-Fi Santai' },
  { value: 'ambient', label: 'Ambient Lembut' },
  { value: 'cinematic', label: 'Sinematik' },
  { value: 'upbeat', label: 'Ceria Dinamis' },
  { value: 'none', label: 'Tanpa Musik' },
];

const MOTION_OPTIONS: Array<{ value: MotionKind; label: string }> = [
  { value: 'zoom-in', label: 'Zoom Masuk' },
  { value: 'zoom-out', label: 'Zoom Keluar' },
  { value: 'pan-right', label: 'Geser Kanan' },
  { value: 'pan-left', label: 'Geser Kiri' },
];

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore (Jernih & Ramah)' },
  { id: 'Puck', label: 'Puck (Ceria & Aktif)' },
  { id: 'Charon', label: 'Charon (Tenang & Berat)' },
  { id: 'Fenrir', label: 'Fenrir (Tegas & Narator)' },
  { id: 'Zephyr', label: 'Zephyr (Hangat & Santai)' },
];

export function PromptStudioView({
  project,
  onChangeProject,
  onGenerateFromPrompt,
  isGenerating,
  genError,
  voiceoverBlob,
  onGenerateVoiceover,
  isGeneratingVoice,
  voiceError,
  onExport,
  isExporting,
  exportProgress,
  onGoShare,
}: PromptStudioViewProps) {
  const [promptText, setPromptText] = useState(project.prompt || PROMPT_STARTERS[0]);
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [durationTarget, setDurationTarget] = useState(20);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeIdx = Math.min(selectedSceneIdx, Math.max(0, project.scenes.length - 1));
  const activeScene = project.scenes[safeIdx];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim() || isGenerating) return;
    await onGenerateFromPrompt({
      prompt: promptText.trim(),
      style,
      aspectRatio: project.aspectRatio,
      durationSec: durationTarget,
    });
    setSelectedSceneIdx(0);
  };

  const updateScene = (idx: number, patch: Partial<VideoScene>) => {
    const nextScenes = project.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    const durationSec = nextScenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
    onChangeProject({ ...project, scenes: nextScenes, durationSec });
  };

  const addScene = () => {
    if (project.scenes.length >= 8) return;
    const nextScene: VideoScene = {
      id: `sc-${Date.now()}`,
      headline: 'Poin Tambahan Penting',
      subtext: 'Tambahkan pesan singkat agar penonton tetap menyimak sampai akhir.',
      narration: 'Ini poin tambahan yang bisa kamu sesuaikan sesuai kebutuhan kontenmu.',
      durationSec: 5,
      visualPreset: 'desk',
      motion: 'zoom-in',
      badge: 'POIN',
    };
    const nextScenes = [...project.scenes, nextScene];
    const durationSec = nextScenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
    onChangeProject({ ...project, scenes: nextScenes, durationSec });
    setSelectedSceneIdx(nextScenes.length - 1);
  };

  const removeScene = (idx: number) => {
    if (project.scenes.length <= 1) return;
    const nextScenes = project.scenes.filter((_, i) => i !== idx);
    const durationSec = nextScenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
    onChangeProject({ ...project, scenes: nextScenes, durationSec });
    setSelectedSceneIdx(Math.max(0, idx - 1));
  };

  const handleUploadSceneImage = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateScene(safeIdx, { customImageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Column 1: Prompt & Format Controls */}
      <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#13171D] p-5 lg:col-span-4">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-white">
            Buat Video dari Prompt
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-neutral-400">
            Tulis ide kontenmu. Sistem akan menyusun adegan, teks layar, narasi, dan caption siap bagikan ke Facebook & YouTube.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="creator-prompt" className="text-xs font-semibold text-neutral-200">
              Ide atau Prompt Video
            </label>
            <textarea
              id="creator-prompt"
              rows={4}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Contoh: 3 alasan kenapa kopi lokal Indonesia makin digemari dunia..."
              className="w-full resize-none rounded-xl border border-white/12 bg-[#0B0D10] px-3.5 py-3 text-sm leading-relaxed text-white placeholder:text-neutral-500 focus:border-[#F97316] focus:outline-none"
            />
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-0.5 text-xs text-neutral-400">
              {PROMPT_STARTERS.slice(0, 3).map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setPromptText(starter)}
                  className="text-left underline decoration-white/20 underline-offset-4 transition-colors hover:text-white hover:decoration-[#F97316] cursor-pointer"
                >
                  {starter.slice(0, 32)}…
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratio */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-neutral-200">Rasio Format Platform</span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#0B0D10] p-1">
              {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ratio) => {
                const active = project.aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onChangeProject({ ...project, aspectRatio: ratio })}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1D232C] text-white font-semibold'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    <span className="font-mono tabular-nums">{ASPECT_DIMENSIONS[ratio].label}</span>
                    <span className="text-[10px] font-normal text-neutral-400 truncate max-w-full">
                      {ratio === '9:16' ? 'Reels/Shorts' : ratio === '16:9' ? 'YouTube/FB' : 'Feed'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Style & Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="video-style" className="text-xs font-semibold text-neutral-200">
                Gaya Konten
              </label>
              <select
                id="video-style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="min-h-[42px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="video-dur" className="text-xs font-semibold text-neutral-200">
                Target Durasi
              </label>
              <select
                id="video-dur"
                value={durationTarget}
                onChange={(e) => setDurationTarget(Number(e.target.value))}
                className="min-h-[42px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 font-mono text-xs text-white tabular-nums focus:border-[#F97316] focus:outline-none"
              >
                <option value={15}>15 detik</option>
                <option value={20}>20 detik</option>
                <option value={30}>30 detik</option>
                <option value={45}>45 detik</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isGenerating || !promptText.trim()}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyusun Video AI...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Generate Video & Naskah</span>
              </>
            )}
          </button>

          {genError && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200">
              {genError}
            </p>
          )}
        </form>

        {/* Global Look & Sound */}
        <div className="flex flex-col gap-4 border-t border-white/8 pt-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="creator-handle" className="text-xs font-medium text-neutral-300">
                Watermark Kreator
              </label>
              <input
                id="creator-handle"
                type="text"
                value={project.creatorHandle}
                onChange={(e) => onChangeProject({ ...project, creatorHandle: e.target.value })}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="music-mood" className="text-xs font-medium text-neutral-300">
                Musik Latar
              </label>
              <select
                id="music-mood"
                value={project.musicMood}
                onChange={(e) =>
                  onChangeProject({ ...project, musicMood: e.target.value as MusicMood })
                }
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              >
                {MUSIC_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="filter-preset" className="text-xs font-medium text-neutral-300">
                Filter Warna
              </label>
              <select
                id="filter-preset"
                value={project.filterPreset}
                onChange={(e) =>
                  onChangeProject({ ...project, filterPreset: e.target.value as FilterPreset })
                }
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              >
                {(Object.keys(FILTER_CSS) as FilterPreset[]).map((key) => (
                  <option key={key} value={key}>
                    {FILTER_CSS[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-neutral-300">Warna Aksen</span>
              <div className="flex h-[40px] items-center gap-2">
                {(Object.keys(ACCENT_COLORS) as AccentPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onChangeProject({ ...project, accentPreset: key })}
                    aria-label={ACCENT_COLORS[key].label}
                    className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                      project.accentPreset === key ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#13171D]' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: ACCENT_COLORS[key].hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Optional AI Voiceover */}
          <div className="flex flex-col gap-2 border-t border-white/8 pt-4">
            <div className="flex items-center justify-between">
              <label htmlFor="voice-choice" className="text-xs font-semibold text-neutral-200">
                Narasi Suara AI (Bahasa Indonesia)
              </label>
              {voiceoverBlob && (
                <span className="text-[11px] font-medium text-emerald-400">Siap dipakai</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                id="voice-choice"
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void onGenerateVoiceover(selectedVoice)}
                disabled={isGeneratingVoice}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/14 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {isGeneratingVoice ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                <span>Buat Suara</span>
              </button>
            </div>
            {voiceError && (
              <p className="text-xs leading-relaxed text-amber-300">{voiceError}</p>
            )}
          </div>
        </div>
      </section>

      {/* Column 2: Live Video Monitor */}
      <section className="flex flex-col gap-4 lg:col-span-4">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-white truncate">
              {project.title}
            </h2>
            <p className="text-xs text-neutral-400 truncate">{project.hook}</p>
          </div>
          <button
            type="button"
            onClick={onGoShare}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Bagikan</span>
          </button>
        </div>

        <StudioPlayer
          project={project}
          voiceoverBlob={voiceoverBlob}
          onExport={onExport}
          isExporting={isExporting}
          exportProgress={exportProgress}
          activeSceneIndex={safeIdx}
          onSceneIndexChange={(idx) => setSelectedSceneIdx(idx)}
        />
      </section>

      {/* Column 3: Scene Timeline & Inspector */}
      <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#13171D] p-5 lg:col-span-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-white">
            Susunan Adegan
          </h2>
          <button
            type="button"
            onClick={addScene}
            disabled={project.scenes.length >= 8}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/12 px-2.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/8 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah</span>
          </button>
        </div>

        {/* Scene Selector Strip */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          {project.scenes.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => setSelectedSceneIdx(idx)}
              className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                idx === safeIdx
                  ? 'border-[#F97316] bg-[#F97316]/12 text-white font-semibold'
                  : 'border-white/10 bg-[#0B0D10] text-neutral-400 hover:text-white'
              }`}
            >
              <span className="font-mono tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
              <span className="max-w-[90px] truncate">{scene.badge || 'ADEGAN'}</span>
              <span className="font-mono text-[10px] opacity-70 tabular-nums">{scene.durationSec}s</span>
            </button>
          ))}
        </div>

        {activeScene && (
          <div className="flex flex-col gap-3.5 border-t border-white/8 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">
                Edit Adegan {String(safeIdx + 1).padStart(2, '0')}
              </span>
              {project.scenes.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeScene(safeIdx)}
                  className="inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2 flex flex-col gap-1">
                <label className="text-[11px] font-medium text-neutral-400">Label Singkat</label>
                <input
                  type="text"
                  value={activeScene.badge}
                  onChange={(e) => updateScene(safeIdx, { badge: e.target.value })}
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-neutral-400">Durasi (dtk)</label>
                <input
                  type="number"
                  min={2}
                  max={15}
                  value={activeScene.durationSec}
                  onChange={(e) =>
                    updateScene(safeIdx, {
                      durationSec: Math.min(15, Math.max(2, Number(e.target.value) || 4)),
                    })
                  }
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 font-mono text-xs text-white tabular-nums focus:border-[#F97316] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-neutral-400">Judul di Layar</label>
              <input
                type="text"
                value={activeScene.headline}
                onChange={(e) => updateScene(safeIdx, { headline: e.target.value })}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#0B0D10] px-3 text-sm font-medium text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-neutral-400">Subteks Pendukung</label>
              <textarea
                rows={2}
                value={activeScene.subtext}
                onChange={(e) => updateScene(safeIdx, { subtext: e.target.value })}
                className="w-full resize-none rounded-lg border border-white/12 bg-[#0B0D10] px-3 py-2 text-xs leading-relaxed text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-neutral-400">Naskah Narasi Suara</label>
              <textarea
                rows={2}
                value={activeScene.narration}
                onChange={(e) => updateScene(safeIdx, { narration: e.target.value })}
                className="w-full resize-none rounded-lg border border-white/12 bg-[#0B0D10] px-3 py-2 text-xs leading-relaxed text-neutral-200 focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-neutral-400">Visual Latar</label>
                <select
                  value={activeScene.visualPreset}
                  onChange={(e) =>
                    updateScene(safeIdx, {
                      visualPreset: e.target.value as VisualPreset,
                      customImageUrl: undefined,
                    })
                  }
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0B0D10] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                >
                  {(Object.keys(VISUAL_ASSETS) as VisualPreset[]).map((key) => (
                    <option key={key} value={key}>
                      {VISUAL_ASSETS[key].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-neutral-400">Gerak Kamera</label>
                <select
                  value={activeScene.motion}
                  onChange={(e) =>
                    updateScene(safeIdx, { motion: e.target.value as MotionKind })
                  }
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0B0D10] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                >
                  {MOTION_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Custom Photo Upload for Scene */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUploadSceneImage(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/[0.02] px-3 text-xs font-medium text-neutral-200 transition-colors hover:border-[#F97316]/60 hover:text-white cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>
                  {activeScene.customImageUrl ? 'Ganti Foto Sendiri' : 'Pakai Foto Sendiri'}
                </span>
              </button>
              {activeScene.customImageUrl && (
                <button
                  type="button"
                  onClick={() => updateScene(safeIdx, { customImageUrl: undefined })}
                  className="min-h-[40px] rounded-lg border border-white/12 px-3 text-xs text-neutral-400 hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
