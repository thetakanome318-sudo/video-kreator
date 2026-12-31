import { Download, Film, Search, Share2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { VISUAL_ASSETS, type StudioProject } from '../types/studio';
import { PWAInstallButton } from './PWAInstallButton';

interface LibraryViewProps {
  projects: StudioProject[];
  activeProjectId: string;
  onOpenProject: (project: StudioProject) => void;
  onShareProject: (project: StudioProject) => void;
  onDeleteProject: (projectId: string) => void;
  onDownloadProject: (projectId: string) => void;
  onGoCreate: () => void;
}

export function LibraryView({
  projects,
  activeProjectId,
  onOpenProject,
  onShareProject,
  onDeleteProject,
  onDownloadProject,
  onGoCreate,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'prompt' | 'remix' | '9:16' | '16:9'>('all');

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const q = query.trim().toLowerCase();
      const matchesText =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.hook.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q);
      const matchesFilter =
        filterMode === 'all' ||
        (filterMode === 'prompt' && p.mode === 'prompt') ||
        (filterMode === 'remix' && p.mode === 'remix') ||
        (filterMode === '9:16' && p.aspectRatio === '9:16') ||
        (filterMode === '16:9' && p.aspectRatio === '16:9');
      return matchesText && matchesFilter;
    });
  }, [projects, query, filterMode]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Koleksi Video & Draft
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Semua proyek dan video hasil render tersimpan di perangkat ini agar bisa diedit ulang atau dibagikan kapan saja.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onGoCreate}
            className="min-h-[40px] rounded-lg bg-[#F97316] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EA580C] whitespace-nowrap cursor-pointer"
          >
            Buat Video Baru
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#13171D] p-1 border border-white/8">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'prompt', label: 'Dari Prompt' },
              { id: 'remix', label: 'Remix Video' },
              { id: '9:16', label: '9:16' },
              { id: '16:9', label: '16:9' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === tab.id
                  ? 'bg-[#1F2631] text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul atau ide video..."
            className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#13171D] pl-9 pr-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#F97316] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#13171D] px-6 py-16 text-center">
          <Film className="h-8 w-8 text-neutral-500" />
          <div className="font-display text-base font-semibold text-white">
            Belum ada proyek yang cocok
          </div>
          <p className="max-w-sm text-sm text-neutral-400">
            Mulai buat video pertama dari prompt atau ubah filter pencarian di atas.
          </p>
          <button
            type="button"
            onClick={onGoCreate}
            className="mt-2 min-h-[42px] rounded-lg bg-[#F97316] px-4 text-xs font-semibold text-white hover:bg-[#EA580C] cursor-pointer"
          >
            Mulai Membuat Video
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const firstScene = item.scenes[0];
            const imgSrc =
              item.thumbnailUrl ||
              firstScene?.customImageUrl ||
              VISUAL_ASSETS[firstScene?.visualPreset || 'desk']?.src ||
              VISUAL_ASSETS.desk.src;
            const dateText = new Date(item.createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
            });
            const isCurrent = item.id === activeProjectId;

            return (
              <article
                key={item.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-[#13171D] transition-colors ${
                  isCurrent ? 'border-[#F97316]/60' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B0D10]">
                  <img
                    src={imgSrc}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between font-mono text-[11px] text-white/90 tabular-nums">
                    <span>{item.aspectRatio} · {item.durationSec}s</span>
                    <span>{item.hasExportedVideo ? 'Siap Unduh' : 'Draft'}</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="text-xs text-neutral-400">
                    {item.mode === 'prompt' ? 'Dari Prompt' : 'Remix Video'}
                    <span aria-hidden="true"> · </span>
                    <span>{dateText}</span>
                    {isCurrent && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-[#F97316]">Aktif</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-base font-semibold leading-snug text-white">
                    {item.title}
                  </h2>
                  <p className="line-clamp-2 text-xs leading-relaxed text-neutral-400">
                    {item.hook}
                  </p>

                  <div className="mt-auto flex items-center gap-2 pt-3 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onOpenProject(item)}
                      className="min-h-[38px] flex-1 rounded-lg bg-white/8 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/14 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareProject(item)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/8 cursor-pointer"
                      aria-label="Bagikan proyek"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Bagikan</span>
                    </button>
                    {item.hasExportedVideo && (
                      <button
                        type="button"
                        onClick={() => onDownloadProject(item.id)}
                        className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-white/12 text-neutral-200 transition-colors hover:bg-white/8 cursor-pointer"
                        aria-label="Unduh video"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteProject(item.id)}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-white/10 text-neutral-400 transition-colors hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
                      aria-label="Hapus proyek"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
