import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { useState } from 'react';
import { ASPECT_DIMENSIONS, type ShareCopyPack, type StudioProject } from '../types/studio';

interface ShareViewProps {
  project: StudioProject;
  exportedVideoUrl: string | null;
  exportedVideoBlob: Blob | null;
  exportedExt: string;
  onExportNow: () => void;
  isExporting: boolean;
  exportProgress: number;
  onUpdateShare: (next: ShareCopyPack) => void;
}

type PlatformKey = 'facebook' | 'youtube' | 'instagram' | 'tiktok' | 'whatsapp' | 'x';

const PLATFORM_META: Array<{
  id: PlatformKey;
  name: string;
  ratioTip: string;
  uploadUrl: string;
  uploadLabel: string;
}> = [
  {
    id: 'facebook',
    name: 'Facebook / Reels',
    ratioTip: '9:16 untuk Reels · 16:9 untuk Video Feed',
    uploadUrl: 'https://www.facebook.com/reels/create/',
    uploadLabel: 'Buka Facebook Reels',
  },
  {
    id: 'youtube',
    name: 'YouTube / Shorts',
    ratioTip: '9:16 untuk Shorts · 16:9 untuk Video Reguler',
    uploadUrl: 'https://studio.youtube.com/',
    uploadLabel: 'Buka YouTube Studio',
  },
  {
    id: 'instagram',
    name: 'Instagram Reels',
    ratioTip: '9:16 layar penuh disarankan',
    uploadUrl: 'https://www.instagram.com/',
    uploadLabel: 'Buka Instagram',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    ratioTip: '9:16 durasi 15–60 detik',
    uploadUrl: 'https://www.tiktok.com/creator-center/upload',
    uploadLabel: 'Buka TikTok Studio',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Status',
    ratioTip: '9:16 maksimal 30 detik per klip',
    uploadUrl: 'https://web.whatsapp.com/',
    uploadLabel: 'Buka WhatsApp Web',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    ratioTip: '16:9 atau 1:1 mudah tampil di timeline',
    uploadUrl: 'https://x.com/compose/post',
    uploadLabel: 'Buka Composer X',
  },
];

export function ShareView({
  project,
  exportedVideoUrl,
  exportedVideoBlob,
  exportedExt,
  onExportNow,
  isExporting,
  exportProgress,
  onUpdateShare,
}: ShareViewProps) {
  const [platform, setPlatform] = useState<PlatformKey>('facebook');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  const [nativeShareMsg, setNativeShareMsg] = useState<string | null>(null);

  const meta = PLATFORM_META.find((p) => p.id === platform) || PLATFORM_META[0];
  const dims = ASPECT_DIMENSIONS[project.aspectRatio];

  const getCaptionForPlatform = (id: PlatformKey): string => {
    switch (id) {
      case 'facebook':
        return project.share.facebookCaption;
      case 'youtube':
        return project.share.youtubeDescription;
      case 'instagram':
        return project.share.instagramCaption;
      case 'tiktok':
        return project.share.tiktokCaption;
      case 'whatsapp':
        return project.share.whatsappText;
      case 'x':
        return project.share.xText;
    }
  };

  const setCaptionForPlatform = (id: PlatformKey, text: string) => {
    const next = { ...project.share };
    if (id === 'facebook') next.facebookCaption = text;
    else if (id === 'youtube') next.youtubeDescription = text;
    else if (id === 'instagram') next.instagramCaption = text;
    else if (id === 'tiktok') next.tiktokCaption = text;
    else if (id === 'whatsapp') next.whatsappText = text;
    else if (id === 'x') next.xText = text;
    onUpdateShare(next);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleNativeShare = async () => {
    setNativeShareMsg(null);
    const captionText = `${project.share.youtubeTitle}\n\n${getCaptionForPlatform(platform)}`;
    if (typeof navigator === 'undefined' || !navigator.share) {
      await copyText('native', captionText);
      setNativeShareMsg('Browser ini tidak mendukung share langsung. Caption sudah disalin—unduh video lalu unggah ke platform tujuan.');
      return;
    }

    try {
      if (exportedVideoBlob) {
        const fileName = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'kreatorframe'}.${exportedExt}`;
        const file = new File([exportedVideoBlob], fileName, {
          type: exportedVideoBlob.type || 'video/webm',
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: project.share.youtubeTitle,
            text: getCaptionForPlatform(platform),
            files: [file],
          });
          setNativeShareMsg('Berhasil membuka menu berbagi perangkat.');
          return;
        }
      }
      await navigator.share({
        title: project.share.youtubeTitle,
        text: captionText,
      });
    } catch {
      // User dismissed share sheet cleanly
    }
  };

  const handleRewrite = async () => {
    setIsRewriting(true);
    setRewriteError(null);
    try {
      const res = await fetch('/api/studio/rewrite-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: meta.name,
          tone: 'Natural, memancing komentar & share',
          topic: `${project.title} — ${project.hook}`,
          currentCaption: getCaptionForPlatform(platform),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menulis ulang caption.');
      if (data.caption) setCaptionForPlatform(platform, data.caption);
    } catch (err) {
      setRewriteError(err instanceof Error ? err.message : 'Gagal menulis ulang caption.');
    } finally {
      setIsRewriting(false);
    }
  };

  const currentCaption = getCaptionForPlatform(platform);
  const fullHashtags = project.share.hashtags.join(' ');
  const fileName = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'kreatorframe'}.${exportedExt}`;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left: Video Output & Native Share */}
      <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#13171D] p-5 lg:col-span-5">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-white">
            Bagikan ke Media Sosial
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Unduh file video lalu unggah ke Facebook, YouTube, Instagram, TikTok, WhatsApp, atau X dengan teks yang sudah dioptimalkan.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#08090C]">
          {exportedVideoUrl ? (
            <video
              src={exportedVideoUrl}
              controls
              playsInline
              className="mx-auto max-h-[380px] w-full bg-black object-contain"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div className="font-display text-base font-semibold text-white">
                Video belum dirender menjadi file
              </div>
              <p className="max-w-xs text-xs leading-relaxed text-neutral-400">
                Render dulu proyek aktif ({dims.width}×{dims.height}, {project.durationSec} detik) agar siap diunduh dan dibagikan ke aplikasi sosial.
              </p>
              <button
                type="button"
                onClick={onExportNow}
                disabled={isExporting}
                className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F97316] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Merender {Math.round(exportProgress * 100)}%</span>
                  </>
                ) : (
                  <span>Render Video Sekarang</span>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          {exportedVideoUrl ? (
            <a
              href={exportedVideoUrl}
              download={fileName}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EA580C] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Video ({exportedExt.toUpperCase()})</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onExportNow}
              disabled={isExporting}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{isExporting ? `Merender ${Math.round(exportProgress * 100)}%` : 'Render & Siapkan Unduhan'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            <span>Bagikan via Aplikasi</span>
          </button>
        </div>

        {nativeShareMsg && (
          <p className="text-xs leading-relaxed text-neutral-300">{nativeShareMsg}</p>
        )}

        <div className="border-t border-white/8 pt-3 text-xs text-neutral-400">
          {project.title} · <span className="font-mono tabular-nums">{project.aspectRatio}</span> ·{' '}
          <span className="font-mono tabular-nums">{project.durationSec} detik</span>
        </div>
      </section>

      {/* Right: Multi-Platform Publishing Composer */}
      <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#13171D] p-5 lg:col-span-7">
        {/* Platform Selector */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          {PLATFORM_META.map((item) => {
            const active = platform === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPlatform(item.id);
                  setRewriteError(null);
                }}
                className={`min-h-[42px] shrink-0 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#F97316] bg-[#F97316]/12 text-white'
                    : 'border-white/10 bg-[#0B0D10] text-neutral-400 hover:text-white'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">{meta.name}</h2>
            <p className="text-xs text-neutral-400">{meta.ratioTip}</p>
          </div>
          <a
            href={meta.uploadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap"
          >
            <span>{meta.uploadLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* YouTube SEO Title */}
        {platform === 'youtube' && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-200">Judul Video YouTube</label>
              <button
                type="button"
                onClick={() => void copyText('yt-title', project.share.youtubeTitle)}
                className="inline-flex items-center gap-1 text-xs text-neutral-300 hover:text-white cursor-pointer"
              >
                {copiedKey === 'yt-title' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Judul</span>
                  </>
                )}
              </button>
            </div>
            <input
              type="text"
              value={project.share.youtubeTitle}
              onChange={(e) => onUpdateShare({ ...project.share, youtubeTitle: e.target.value })}
              className="min-h-[42px] rounded-xl border border-white/12 bg-[#0B0D10] px-3.5 text-sm font-medium text-white focus:border-[#F97316] focus:outline-none"
            />
          </div>
        )}

        {/* Caption Editor */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-neutral-200">
              {platform === 'youtube' ? 'Deskripsi Video' : `Caption ${meta.name}`}
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleRewrite()}
                disabled={isRewriting}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F97316] hover:text-[#FB923C] disabled:opacity-50 cursor-pointer"
              >
                {isRewriting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>Tulis Ulang AI</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    'caption',
                    platform === 'whatsapp' || platform === 'x'
                      ? currentCaption
                      : `${currentCaption}\n\n${fullHashtags}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/14 cursor-pointer"
              >
                {copiedKey === 'caption' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Caption</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            value={currentCaption}
            onChange={(e) => setCaptionForPlatform(platform, e.target.value)}
            className="w-full resize-none rounded-xl border border-white/12 bg-[#0B0D10] px-3.5 py-3 text-sm leading-relaxed text-white focus:border-[#F97316] focus:outline-none"
          />

          {rewriteError && (
            <p className="text-xs text-rose-300">{rewriteError}</p>
          )}
        </div>

        {/* Hashtags / YouTube Tags */}
        <div className="flex flex-col gap-2 border-t border-white/8 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-200">
              {platform === 'youtube' ? 'Tag SEO YouTube' : 'Hashtag Rekomendasi'}
            </span>
            <button
              type="button"
              onClick={() =>
                void copyText(
                  'tags',
                  platform === 'youtube' ? project.share.youtubeTags.join(', ') : fullHashtags
                )
              }
              className="inline-flex items-center gap-1 text-xs text-neutral-300 hover:text-white cursor-pointer"
            >
              {copiedKey === 'tags' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
          </div>
          <p className="rounded-xl border border-white/8 bg-[#0B0D10] px-3.5 py-2.5 text-xs leading-relaxed text-neutral-300">
            {platform === 'youtube' ? project.share.youtubeTags.join(', ') : fullHashtags}
          </p>
        </div>

        {/* Quick WhatsApp / Facebook link preview hint */}
        {platform === 'facebook' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-4 text-xs text-neutral-400">
            <span>
              Tips: Untuk Facebook Reels, gunakan rasio <strong className="text-neutral-200">9:16</strong> lalu tempel caption di atas.
            </span>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.origin)}&quote=${encodeURIComponent(currentCaption)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#F97316] underline underline-offset-4 hover:text-[#FB923C]"
            >
              Bagikan Tautan Studio ke FB
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
