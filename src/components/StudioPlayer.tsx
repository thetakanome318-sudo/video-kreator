import { Pause, Play, RotateCcw, Volume2, VolumeX, Download, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createStudioAudioEngine, decodeWavToAudioBuffer } from '../lib/audioEngine';
import { getSceneAtTime, loadImage, renderStoryboardFrame } from '../lib/videoRenderer';
import {
  ASPECT_DIMENSIONS,
  VISUAL_ASSETS,
  formatTimecode,
  type StudioProject,
} from '../types/studio';

interface StudioPlayerProps {
  project: StudioProject;
  voiceoverBlob: Blob | null;
  onExport: () => void;
  isExporting: boolean;
  exportProgress: number;
  activeSceneIndex?: number;
  onSceneIndexChange?: (idx: number) => void;
}

export function StudioPlayer({
  project,
  voiceoverBlob,
  onExport,
  isExporting,
  exportProgress,
  activeSceneIndex,
  onSceneIndexChange,
}: StudioPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Record<string, HTMLImageElement | null>>({});
  const audioRef = useRef<ReturnType<typeof createStudioAudioEngine> | null>(null);
  const rafRef = useRef<number>(0);
  const startWallRef = useRef<number>(0);
  const timeRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [imagesReady, setImagesReady] = useState(0);

  const totalDuration = useMemo(
    () => Math.max(1, project.scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0)),
    [project.scenes]
  );

  const dims = ASPECT_DIMENSIONS[project.aspectRatio] || ASPECT_DIMENSIONS['9:16'];

  // Preload images for active project
  useEffect(() => {
    let active = true;
    const urls = Array.from(
      new Set(
        project.scenes.map(
          (s) => s.customImageUrl || VISUAL_ASSETS[s.visualPreset]?.src || VISUAL_ASSETS.desk.src
        )
      )
    );
    Promise.all(
      urls.map(async (url) => {
        if (!imagesRef.current[url]) {
          imagesRef.current[url] = await loadImage(url);
        }
      })
    ).then(() => {
      if (active) setImagesReady((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, [project.scenes]);

  // Draw current frame whenever state updates while paused
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderStoryboardFrame(ctx, dims.width, dims.height, project, currentTime, imagesRef.current);
  }, [project, currentTime, dims.width, dims.height, imagesReady]);

  // Jump to selected scene if edited from panel
  useEffect(() => {
    if (activeSceneIndex === undefined || isPlaying) return;
    let offset = 0;
    for (let i = 0; i < activeSceneIndex && i < project.scenes.length; i++) {
      offset += Math.max(2, project.scenes[i].durationSec);
    }
    timeRef.current = offset + 0.6;
    setCurrentTime(offset + 0.6);
  }, [activeSceneIndex]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      stopAudio();
    };
  }, []);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      cancelAnimationFrame(rafRef.current);
      stopAudio();
      return;
    }

    let cancelled = false;
    const begin = async () => {
      let decoded: AudioBuffer | null = null;
      if (!isMuted && voiceoverBlob && timeRef.current < 1.5) {
        decoded = await decodeWavToAudioBuffer(voiceoverBlob).catch(() => null);
      }
      if (cancelled) return;

      if (!isMuted && (project.musicMood !== 'none' || decoded)) {
        audioRef.current = createStudioAudioEngine(project.musicMood, decoded, true, 0.22);
      }

      startWallRef.current = performance.now() - timeRef.current * 1000;

      const loop = () => {
        if (cancelled) return;
        const t = (performance.now() - startWallRef.current) / 1000;
        if (t >= totalDuration) {
          timeRef.current = 0;
          setCurrentTime(0);
          setIsPlaying(false);
          return;
        }
        timeRef.current = t;
        setCurrentTime(t);

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          renderStoryboardFrame(ctx, dims.width, dims.height, project, t, imagesRef.current);
        }

        const { index } = getSceneAtTime(project.scenes, t);
        if (onSceneIndexChange) onSceneIndexChange(index);

        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    };

    void begin();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      stopAudio();
    };
  }, [isPlaying, isMuted, project, totalDuration, voiceoverBlob, dims.width, dims.height]);

  const togglePlay = () => {
    if (timeRef.current >= totalDuration - 0.1) {
      timeRef.current = 0;
      setCurrentTime(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleRestart = () => {
    setIsPlaying(false);
    timeRef.current = 0;
    setCurrentTime(0);
    if (onSceneIndexChange) onSceneIndexChange(0);
  };

  const handleScrub = (value: number) => {
    setIsPlaying(false);
    timeRef.current = value;
    setCurrentTime(value);
    const { index } = getSceneAtTime(project.scenes, value);
    if (onSceneIndexChange) onSceneIndexChange(index);
  };

  const frameClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[540px] w-auto max-w-full'
      : project.aspectRatio === '1:1'
      ? 'aspect-square max-h-[480px] w-auto max-w-full'
      : 'aspect-video w-full max-h-[460px]';

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex w-full items-center justify-center rounded-2xl border border-white/10 bg-[#08090C] p-4 sm:p-5">
        <div className={`relative overflow-hidden rounded-xl shadow-2xl ${frameClass}`}>
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            onClick={togglePlay}
            className="block h-full w-full cursor-pointer object-contain"
            aria-label="Pratinjau video konten kreator"
          />

          {isExporting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-6 text-center backdrop-blur-sm">
              <Loader2 className="h-8 w-8 animate-spin text-[#F97316]" />
              <div className="font-display text-base font-semibold text-white">
                Merender Video HD
              </div>
              <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#F97316] transition-all duration-150"
                  style={{ width: `${Math.round(exportProgress * 100)}%` }}
                />
              </div>
              <div className="font-mono text-xs text-neutral-300 tabular-nums">
                {Math.round(exportProgress * 100)}% · {dims.width}×{dims.height}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transport Controls */}
      <div className="w-full rounded-xl border border-white/10 bg-[#13171D] p-3.5 sm:p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            disabled={isExporting}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#F97316] text-white transition-colors hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
            aria-label={isPlaying ? 'Jeda video' : 'Putar video'}
          >
            {isPlaying ? <Pause className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            disabled={isExporting}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-neutral-300 transition-colors hover:bg-white/5 hover:text-white cursor-pointer"
            aria-label="Ulangi dari awal"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.1}
              value={currentTime}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="studio-slider w-full"
              aria-label="Garis waktu video"
            />
            <div className="flex items-center justify-between font-mono text-[11px] text-neutral-400 tabular-nums">
              <span>{formatTimecode(currentTime)}</span>
              <span>{formatTimecode(totalDuration)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-neutral-300 transition-colors hover:bg-white/5 hover:text-white cursor-pointer"
            aria-label={isMuted ? 'Nyalakan suara' : 'Bisukan suara'}
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3 text-xs text-neutral-400">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>{project.aspectRatio}</span>
            <span aria-hidden="true">·</span>
            <span>{dims.width}×{dims.height}</span>
            <span aria-hidden="true">·</span>
            <span>{project.scenes.length} adegan</span>
            {voiceoverBlob && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F97316]">Suara AI aktif</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onExport}
            disabled={isExporting}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/14 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isExporting ? 'Merender...' : 'Render & Unduh Video'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
