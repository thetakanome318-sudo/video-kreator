import {
  ACCENT_COLORS,
  ASPECT_DIMENSIONS,
  FILTER_CSS,
  VISUAL_ASSETS,
  type AccentPreset,
  type AspectRatio,
  type CaptionSegment,
  type FilterPreset,
  type MusicMood,
  type StudioProject,
  type VideoScene,
} from '../types/studio';
import { createStudioAudioEngine, decodeWavToAudioBuffer } from './audioEngine';
import { getBestVideoMimeType } from '../types/studio';

const imageCache = new Map<string, HTMLImageElement>();

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  scale = 1,
  offsetX = 0,
  offsetY = 0
) {
  if (!srcW || !srcH) return;
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  let drawW = dstW;
  let drawH = dstH;
  if (srcRatio > dstRatio) {
    drawH = dstH * scale;
    drawW = drawH * srcRatio;
  } else {
    drawW = dstW * scale;
    drawH = drawW / srcRatio;
  }
  const dx = (dstW - drawW) / 2 + offsetX;
  const dy = (dstH - drawH) / 2 + offsetY;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

export function getSceneAtTime(
  scenes: VideoScene[],
  timeSec: number
): { scene: VideoScene; index: number; localTime: number; progress: number; totalDuration: number } {
  const totalDuration = Math.max(1, scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0));
  const clamped = Math.min(totalDuration - 0.001, Math.max(0, timeSec));
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(2, scenes[i].durationSec);
    if (clamped < cursor + dur || i === scenes.length - 1) {
      const localTime = Math.max(0, Math.min(dur, clamped - cursor));
      return {
        scene: scenes[i],
        index: i,
        localTime,
        progress: dur > 0 ? localTime / dur : 0,
        totalDuration,
      };
    }
    cursor += dur;
  }
  return {
    scene: scenes[0],
    index: 0,
    localTime: 0,
    progress: 0,
    totalDuration,
  };
}

export function renderStoryboardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: StudioProject,
  timeSec: number,
  images: Record<string, HTMLImageElement | null>
) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const scenes = project.scenes.length > 0 ? project.scenes : [];
  if (scenes.length === 0) {
    ctx.fillStyle = '#0B0D10';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  const { scene, index, progress, localTime, totalDuration } = getSceneAtTime(scenes, timeSec);
  const accent = ACCENT_COLORS[project.accentPreset as AccentPreset] || ACCENT_COLORS.amber;
  const imgSrc = scene.customImageUrl || VISUAL_ASSETS[scene.visualPreset]?.src || VISUAL_ASSETS.desk.src;
  const img = images[imgSrc] || null;
  const filterCss = FILTER_CSS[project.filterPreset]?.css || 'none';

  // Background base
  ctx.fillStyle = '#0B0D10';
  ctx.fillRect(0, 0, width, height);

  // Camera Ken Burns motion
  const p = progress;
  let scale = 1.08;
  let offsetX = 0;
  let offsetY = 0;
  const panDist = Math.min(width, height) * 0.045;
  if (scene.motion === 'zoom-in') {
    scale = 1.02 + p * 0.14;
  } else if (scene.motion === 'zoom-out') {
    scale = 1.18 - p * 0.14;
  } else if (scene.motion === 'pan-left') {
    scale = 1.14;
    offsetX = panDist * (0.5 - p);
  } else {
    scale = 1.14;
    offsetX = panDist * (p - 0.5);
  }

  ctx.save();
  ctx.filter = filterCss;
  if (img) {
    drawCover(ctx, img, img.naturalWidth, img.naturalHeight, width, height, scale, offsetX, offsetY);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#13171D');
    grad.addColorStop(1, '#1F2633');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  // Subtle crossfade dark wash at scene entry
  const entryAlpha = localTime < 0.35 ? 1 - localTime / 0.35 : 0;
  if (entryAlpha > 0) {
    ctx.fillStyle = `rgba(11, 13, 16, ${entryAlpha * 0.65})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Contrast scrims for crisp readable typography across every luminance
  const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.34);
  topScrim.addColorStop(0, 'rgba(7, 9, 12, 0.72)');
  topScrim.addColorStop(1, 'rgba(7, 9, 12, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, height * 0.34);

  const bottomScrim = ctx.createLinearGradient(0, height * 0.42, 0, height);
  bottomScrim.addColorStop(0, 'rgba(7, 9, 12, 0)');
  bottomScrim.addColorStop(0.55, 'rgba(7, 9, 12, 0.72)');
  bottomScrim.addColorStop(1, 'rgba(7, 9, 12, 0.92)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, height * 0.42, width, height * 0.58);

  const pad = Math.round(width * 0.068);
  const isWide = width > height;

  // Segmented timeline bar at top
  const barY = Math.round(height * 0.032);
  const gap = 8;
  const segW = (width - pad * 2 - gap * (scenes.length - 1)) / scenes.length;
  scenes.forEach((_, idx) => {
    const x = pad + idx * (segW + gap);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    drawRoundedRect(ctx, x, barY, segW, 4, 2);
    ctx.fill();

    let fillRatio = 0;
    if (idx < index) fillRatio = 1;
    else if (idx === index) fillRatio = p;
    if (fillRatio > 0) {
      ctx.fillStyle = accent.hex;
      drawRoundedRect(ctx, x, barY, segW * fillRatio, 4, 2);
      ctx.fill();
    }
  });

  // Header creator mark & subtle scene label (unboxed editorial typography)
  const metaY = barY + Math.round(height * 0.036);
  const metaSize = Math.round(Math.min(width, height) * 0.026);
  ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(project.creatorHandle || '@kreatorframe', pad, metaY);

  ctx.font = `600 ${Math.round(metaSize * 0.88)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.textAlign = 'right';
  const sceneCounter = `${String(index + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`;
  ctx.fillText(sceneCounter, width - pad, metaY);

  // Kinetic text entrance animation
  const animT = easeOutCubic(Math.min(1, localTime / 0.52));
  const liftY = (1 - animT) * 28;
  ctx.globalAlpha = 0.2 + animT * 0.8;

  const contentMaxW = isWide ? width * 0.76 : width - pad * 2;
  const baseBottomY = height - Math.round(height * (isWide ? 0.14 : 0.13));

  // Subtext
  const subSize = Math.round(Math.min(width, height) * (isWide ? 0.034 : 0.036));
  ctx.font = `500 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const subLines = wrapText(ctx, scene.subtext, contentMaxW);
  const subLineH = Math.round(subSize * 1.4);

  // Headline
  const headSize = Math.round(Math.min(width, height) * (isWide ? 0.072 : 0.078));
  ctx.font = `700 ${headSize}px "Outfit", system-ui, sans-serif`;
  const headLines = wrapText(ctx, scene.headline, contentMaxW);
  const headLineH = Math.round(headSize * 1.12);

  const blockH = headLines.length * headLineH + 14 + subLines.length * subLineH;
  let y = baseBottomY - blockH + liftY;

  // Scene kicker line (plain typographic kicker, no pill box)
  const kickerSize = Math.round(Math.min(width, height) * 0.025);
  ctx.font = `700 ${kickerSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = accent.hex;
  ctx.textAlign = 'left';
  ctx.fillText((scene.badge || `ADEGAN ${index + 1}`).toUpperCase(), pad, y - Math.round(kickerSize * 1.25));

  // Render headline
  ctx.font = `700 ${headSize}px "Outfit", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  headLines.forEach((line) => {
    ctx.fillText(line, pad, y + headLineH * 0.5);
    y += headLineH;
  });

  // Short accent rule
  y += 8;
  ctx.fillStyle = accent.hex;
  ctx.fillRect(pad, y, Math.round(width * 0.09 * animT), 4);
  y += 18;

  // Render subtext
  ctx.font = `500 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(244, 245, 247, 0.88)';
  subLines.forEach((line) => {
    ctx.fillText(line, pad, y + subLineH * 0.45);
    y += subLineH;
  });

  ctx.globalAlpha = 1;

  // Subtle footer time bar label
  const footY = height - Math.round(height * 0.045);
  ctx.font = `500 ${Math.round(metaSize * 0.82)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(project.title.slice(0, 38), pad, footY);
  ctx.textAlign = 'right';
  const curS = Math.min(totalDuration, Math.max(0, timeSec)).toFixed(1);
  ctx.fillText(`${curS}s / ${totalDuration}s`, width - pad, footY);

  ctx.restore();
}

export function renderRemixVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  videoEl: HTMLVideoElement | null,
  fallbackImg: HTMLImageElement | null,
  opts: {
    filterPreset: FilterPreset;
    accentPreset: AccentPreset;
    overlayTop: string;
    overlayBottom: string;
    creatorHandle: string;
    activeCaption: string;
    progress: number;
  }
) {
  ctx.save();
  ctx.fillStyle = '#0B0D10';
  ctx.fillRect(0, 0, width, height);

  const filterCss = FILTER_CSS[opts.filterPreset]?.css || 'none';
  const accent = ACCENT_COLORS[opts.accentPreset] || ACCENT_COLORS.amber;

  ctx.save();
  ctx.filter = filterCss;
  if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
    drawCover(ctx, videoEl, videoEl.videoWidth, videoEl.videoHeight, width, height, 1);
  } else if (fallbackImg) {
    drawCover(ctx, fallbackImg, fallbackImg.naturalWidth, fallbackImg.naturalHeight, width, height, 1.04);
  }
  ctx.restore();

  // Scrims for readability
  const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.25);
  topScrim.addColorStop(0, 'rgba(7, 9, 12, 0.72)');
  topScrim.addColorStop(1, 'rgba(7, 9, 12, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, height * 0.25);

  const botScrim = ctx.createLinearGradient(0, height * 0.65, 0, height);
  botScrim.addColorStop(0, 'rgba(7, 9, 12, 0)');
  botScrim.addColorStop(1, 'rgba(7, 9, 12, 0.85)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, height * 0.65, width, height * 0.35);

  const pad = Math.round(width * 0.065);
  const isWide = width > height;

  // Progress bar at very top
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = accent.hex;
  ctx.fillRect(0, 0, width * Math.min(1, Math.max(0, opts.progress)), 5);

  // Top hook title
  if (opts.overlayTop.trim()) {
    const size = Math.round(Math.min(width, height) * (isWide ? 0.052 : 0.056));
    ctx.font = `700 ${size}px "Outfit", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const lines = wrapText(ctx, opts.overlayTop.trim(), width - pad * 2);
    lines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, width / 2, Math.round(height * 0.06) + idx * Math.round(size * 1.15));
    });
  }

  // Active subtitle segment
  if (opts.activeCaption.trim()) {
    const subSize = Math.round(Math.min(width, height) * (isWide ? 0.038 : 0.042));
    ctx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const lines = wrapText(ctx, opts.activeCaption.trim(), width - pad * 2.2).slice(0, 2);
    const lineH = Math.round(subSize * 1.3);
    const boxW = Math.min(
      width - pad * 1.6,
      Math.max(...lines.map((l) => ctx.measureText(l).width)) + 36
    );
    const boxH = lines.length * lineH + 20;
    const boxX = (width - boxW) / 2;
    const boxY = height - Math.round(height * 0.16) - boxH;
    ctx.fillStyle = 'rgba(11, 13, 16, 0.78)';
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, boxY + 10 + lineH * (idx + 0.5));
    });
  }

  // Bottom CTA + Creator handle
  const bottomY = height - Math.round(height * 0.06);
  const metaSize = Math.round(Math.min(width, height) * 0.028);
  ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = accent.hex;
  ctx.textAlign = 'center';
  if (opts.overlayBottom.trim()) {
    ctx.fillText(opts.overlayBottom.trim(), width / 2, bottomY - metaSize * 1.25);
  }
  ctx.font = `500 ${Math.round(metaSize * 0.88)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(opts.creatorHandle || '@kreatorframe', width / 2, bottomY);

  ctx.restore();
}

export async function exportStoryboardVideo(
  project: StudioProject,
  voiceoverBlob: Blob | null,
  onProgress: (ratio: number) => void
): Promise<{ blob: Blob; mimeType: string; ext: string }> {
  const { width, height } = ASPECT_DIMENSIONS[project.aspectRatio as AspectRatio] || ASPECT_DIMENSIONS['9:16'];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung di browser ini.');

  // Preload all scene images before recording
  const urls = Array.from(
    new Set(
      project.scenes.map(
        (s) => s.customImageUrl || VISUAL_ASSETS[s.visualPreset]?.src || VISUAL_ASSETS.desk.src
      )
    )
  );
  const loadedEntries = await Promise.all(urls.map(async (u) => [u, await loadImage(u)] as const));
  const images: Record<string, HTMLImageElement | null> = Object.fromEntries(loadedEntries);

  const totalSec = Math.max(3, project.scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0));
  const voiceBuffer = voiceoverBlob ? await decodeWavToAudioBuffer(voiceoverBlob).catch(() => null) : null;

  const canvasStream = canvas.captureStream(30);
  const soundBed = createStudioAudioEngine(project.musicMood as MusicMood, voiceBuffer, false, 0.25);
  const combinedTracks = [
    ...canvasStream.getVideoTracks(),
    ...soundBed.destination.stream.getAudioTracks(),
  ];
  const combinedStream = new MediaStream(combinedTracks);

  const mimeType = getBestVideoMimeType();
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve, reject) => {
    let rafId = 0;
    const startTs = performance.now();

    recorder.onerror = () => {
      cancelAnimationFrame(rafId);
      soundBed.stop();
      reject(new Error('Gagal merekam video. Coba gunakan browser Chrome atau Edge terbaru.'));
    };

    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      soundBed.stop();
      onProgress(1);
      const blob = new Blob(chunks, { type: mimeType });
      resolve({ blob, mimeType, ext });
    };

    recorder.start(250);

    const tick = () => {
      const elapsedSec = (performance.now() - startTs) / 1000;
      renderStoryboardFrame(ctx, width, height, project, elapsedSec, images);
      onProgress(Math.min(0.99, elapsedSec / totalSec));
      if (elapsedSec >= totalSec) {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    tick();
  });
}

export async function exportRemixVideo(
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
  },
  onProgress: (ratio: number) => void
): Promise<{ blob: Blob; mimeType: string; ext: string }> {
  const { width, height } = ASPECT_DIMENSIONS[opts.aspectRatio] || ASPECT_DIMENSIONS['9:16'];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung di browser ini.');

  const videoEl = document.createElement('video');
  videoEl.src = videoUrl;
  videoEl.crossOrigin = 'anonymous';
  videoEl.playsInline = true;
  videoEl.preload = 'auto';

  await new Promise<void>((res, rej) => {
    videoEl.onloadedmetadata = () => res();
    videoEl.onerror = () => rej(new Error('Video sumber gagal dimuat untuk ekspor.'));
  });

  const start = Math.max(0, opts.trimStart);
  const end = Math.min(videoEl.duration || opts.trimEnd, Math.max(start + 1, opts.trimEnd));
  const targetRealDuration = (end - start) / Math.max(0.5, opts.playbackRate);

  videoEl.currentTime = start;
  videoEl.playbackRate = opts.playbackRate;
  await new Promise<void>((res) => {
    videoEl.onseeked = () => res();
    window.setTimeout(res, 250);
  });

  const canvasStream = canvas.captureStream(30);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  // Capture original video audio track if supported
  const vidWithCapture = videoEl as HTMLVideoElement & { captureStream?: () => MediaStream };
  if (typeof vidWithCapture.captureStream === 'function') {
    const vidAudioTracks = vidWithCapture.captureStream().getAudioTracks();
    tracks.push(...vidAudioTracks);
  }

  const mimeType = getBestVideoMimeType();
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const recorder = new MediaRecorder(new MediaStream(tracks), {
    mimeType,
    videoBitsPerSecond: 4_500_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve, reject) => {
    let rafId = 0;
    const wallStart = performance.now();

    recorder.onerror = () => {
      cancelAnimationFrame(rafId);
      videoEl.pause();
      reject(new Error('Gagal mengekspor video remix.'));
    };

    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      videoEl.pause();
      onProgress(1);
      resolve({ blob: new Blob(chunks, { type: mimeType }), mimeType, ext });
    };

    recorder.start(250);
    videoEl.play().catch(() => {
      // If autoplay muted fallback needed
      videoEl.muted = true;
      videoEl.play().catch(() => {});
    });

    const tick = () => {
      const cur = videoEl.currentTime;
      const wallElapsed = (performance.now() - wallStart) / 1000;
      const progress = Math.min(1, Math.max(0, (cur - start) / Math.max(0.1, end - start)));
      const activeSeg = opts.segments.find((s) => cur >= s.startSec && cur <= s.endSec);

      renderRemixVideoFrame(ctx, width, height, videoEl, null, {
        filterPreset: opts.filterPreset,
        accentPreset: opts.accentPreset,
        overlayTop: opts.overlayTop,
        overlayBottom: opts.overlayBottom,
        creatorHandle: opts.creatorHandle,
        activeCaption: activeSeg?.text || '',
        progress,
      });

      onProgress(Math.min(0.99, Math.max(progress, wallElapsed / Math.max(1, targetRealDuration))));

      if (cur >= end || videoEl.ended || wallElapsed >= targetRealDuration + 1.2) {
        if (recorder.state === 'recording') recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    tick();
  });
}

export async function extractVideoKeyframes(
  videoUrl: string,
  count = 3
): Promise<{ frames: string[]; durationSec: number }> {
  const video = document.createElement('video');
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';

  await new Promise<void>((res, rej) => {
    video.onloadedmetadata = () => res();
    video.onerror = () => rej(new Error('Gagal membaca metadata video.'));
  });

  const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
  const frames: string[] = [];
  const canvas = document.createElement('canvas');
  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth || 480, video.videoHeight || 480));
  canvas.width = Math.max(160, Math.round((video.videoWidth || 480) * scale));
  canvas.height = Math.max(160, Math.round((video.videoHeight || 270) * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return { frames, durationSec };

  for (let i = 0; i < count; i++) {
    const target = Math.min(durationSec - 0.1, ((i + 0.5) / count) * durationSec);
    video.currentTime = Math.max(0, target);
    await new Promise<void>((res) => {
      video.onseeked = () => res();
      window.setTimeout(res, 350);
    });
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    frames.push(canvas.toDataURL('image/jpeg', 0.72));
  }

  return { frames, durationSec };
}
