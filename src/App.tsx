import { Clapperboard, Film, FolderKanban, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LibraryView } from './components/LibraryView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PromptStudioView } from './components/PromptStudioView';
import { RemixStudioView } from './components/RemixStudioView';
import { ShareView } from './components/ShareView';
import {
  deleteExportedBlob,
  loadCreatorHandle,
  loadExportedBlob,
  loadSavedProjects,
  persistCreatorHandle,
  persistProjects,
  saveExportedBlob,
} from './lib/storage';
import { exportRemixVideo, exportStoryboardVideo } from './lib/videoRenderer';
import {
  READY_TEMPLATES,
  type AccentPreset,
  type AspectRatio,
  type CaptionSegment,
  type FilterPreset,
  type NavTab,
  type ReadyTemplateVideo,
  type ShareCopyPack,
  type StudioProject,
} from './types/studio';

function templateToProject(tpl: ReadyTemplateVideo, handle: string): StudioProject {
  return {
    id: `proj-${tpl.id}`,
    mode: 'prompt',
    title: tpl.title,
    hook: tpl.hook,
    prompt: tpl.title,
    creatorHandle: handle,
    aspectRatio: tpl.aspectRatio,
    musicMood: tpl.musicMood,
    accentPreset: tpl.accentPreset,
    filterPreset: tpl.filterPreset,
    scenes: tpl.scenes.map((s) => ({ ...s })),
    share: { ...tpl.share },
    createdAt: new Date().toISOString(),
    durationSec: tpl.durationSec,
    sourceTemplateId: tpl.id,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('studio');
  const [creatorHandle, setCreatorHandle] = useState<string>(() => loadCreatorHandle());
  const [projects, setProjects] = useState<StudioProject[]>(() => {
    const saved = loadSavedProjects();
    if (saved.length > 0) return saved;
    return READY_TEMPLATES.slice(0, 3).map((t) => templateToProject(t, loadCreatorHandle()));
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const saved = loadSavedProjects();
    return saved[0]?.id || `proj-${READY_TEMPLATES[0].id}`;
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [voiceoverBlob, setVoiceoverBlob] = useState<Blob | null>(null);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedVideoBlob, setExportedVideoBlob] = useState<Blob | null>(null);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const [exportedExt, setExportedExt] = useState<string>('webm');
  const [toast, setToast] = useState<string | null>(null);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0] || templateToProject(READY_TEMPLATES[0], creatorHandle);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  };

  useEffect(() => {
    persistProjects(projects);
  }, [projects]);

  useEffect(() => {
    persistCreatorHandle(creatorHandle);
  }, [creatorHandle]);

  // Clean up object URLs on change
  useEffect(() => {
    return () => {
      if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
    };
  }, [exportedVideoUrl]);

  // Restore stored video blob when switching active project
  useEffect(() => {
    let cancelled = false;
    void loadExportedBlob(activeProject.id).then((blob) => {
      if (cancelled) return;
      if (blob) {
        setExportedVideoBlob(blob);
        setExportedExt(blob.type.includes('mp4') ? 'mp4' : 'webm');
        setExportedVideoUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      } else {
        setExportedVideoBlob(null);
        setExportedVideoUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeProject.id]);

  const updateActiveProject = (next: StudioProject) => {
    setCreatorHandle(next.creatorHandle);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === next.id);
      if (!exists) return [next, ...prev];
      return prev.map((p) => (p.id === next.id ? next : p));
    });
  };

  const handleGenerateFromPrompt = async (opts: {
    prompt: string;
    style: string;
    aspectRatio: AspectRatio;
    durationSec: number;
  }) => {
    setIsGenerating(true);
    setGenError(null);
    setVoiceoverBlob(null);
    setVoiceError(null);
    try {
      const res = await fetch('/api/studio/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: opts.prompt,
          style: opts.style,
          aspectRatio: opts.aspectRatio,
          durationSec: opts.durationSec,
          creatorHandle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyusun video dari prompt.');

      const scenes = Array.isArray(data.scenes)
        ? data.scenes.map(
            (
              s: {
                headline: string;
                subtext: string;
                narration: string;
                durationSec: number;
                visualPreset: StudioProject['scenes'][number]['visualPreset'];
                motion: StudioProject['scenes'][number]['motion'];
                badge: string;
              },
              idx: number
            ) => ({
              id: `sc-${Date.now()}-${idx}`,
              headline: s.headline || `Adegan ${idx + 1}`,
              subtext: s.subtext || '',
              narration: s.narration || s.headline || '',
              durationSec: Math.min(15, Math.max(3, Number(s.durationSec) || 5)),
              visualPreset: s.visualPreset || 'desk',
              motion: s.motion || 'zoom-in',
              badge: s.badge || `POIN ${idx + 1}`,
            })
          )
        : activeProject.scenes;

      const totalDur = scenes.reduce((acc: number, s: { durationSec: number }) => acc + s.durationSec, 0);
      const newProj: StudioProject = {
        id: `proj-${Date.now()}`,
        mode: 'prompt',
        title: data.title || opts.prompt.slice(0, 48),
        hook: data.hook || opts.prompt,
        prompt: opts.prompt,
        creatorHandle,
        aspectRatio: opts.aspectRatio,
        musicMood: data.musicMood || 'lofi',
        accentPreset: data.accentPreset || 'amber',
        filterPreset: 'cinematic',
        scenes,
        share: data.share || activeProject.share,
        createdAt: new Date().toISOString(),
        durationSec: totalDur,
      };

      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      showToast('Video & naskah berhasil dibuat. Tekan Putar untuk pratinjau!');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Gagal membuat video.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateVoiceover = async (voice: string) => {
    const fullNarration = activeProject.scenes
      .map((s) => s.narration.trim())
      .filter(Boolean)
      .join(' ');
    if (!fullNarration) {
      setVoiceError('Naskah narasi masih kosong.');
      return;
    }
    setIsGeneratingVoice(true);
    setVoiceError(null);
    try {
      const res = await fetch('/api/studio/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: fullNarration.slice(0, 1800),
          voice,
          style: 'Clear, natural, engaging Indonesian content creator voiceover',
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: 'Gagal membuat suara AI.' }));
        throw new Error(errData.error || 'Gagal membuat suara AI.');
      }
      const wavBlob = await res.blob();
      setVoiceoverBlob(wavBlob);
      showToast('Narasi suara AI siap diputar dan dirender ke video!');
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Gagal membuat suara AI.');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const triggerDownload = (url: string, title: string, ext: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'kreatorframe'}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportStoryboard = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportProgress(0);
    try {
      const { blob, ext } = await exportStoryboardVideo(activeProject, voiceoverBlob, (p) =>
        setExportProgress(p)
      );
      await saveExportedBlob(activeProject.id, blob);
      const url = URL.createObjectURL(blob);
      setExportedVideoBlob(blob);
      setExportedExt(ext);
      setExportedVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      updateActiveProject({ ...activeProject, hasExportedVideo: true });
      triggerDownload(url, activeProject.title, ext);
      showToast(`Video berhasil dirender & diunduh (.${ext}). Siap dibagikan!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal merender video.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportUploadedRemix = async (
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
  ) => {
    if (isExporting) return;
    setIsExporting(true);
    setExportProgress(0);
    try {
      const { blob, ext } = await exportRemixVideo(videoUrl, opts, (p) => setExportProgress(p));
      const newProj: StudioProject = {
        id: `remix-${Date.now()}`,
        mode: 'remix',
        title: opts.title,
        hook: opts.overlayTop || opts.title,
        prompt: opts.overlayTop,
        creatorHandle: opts.creatorHandle,
        aspectRatio: opts.aspectRatio,
        musicMood: 'none',
        accentPreset: opts.accentPreset,
        filterPreset: opts.filterPreset,
        scenes: [
          {
            id: `rm-${Date.now()}`,
            headline: opts.overlayTop,
            subtext: opts.overlayBottom,
            narration: '',
            durationSec: Math.max(2, Math.round(opts.trimEnd - opts.trimStart)),
            visualPreset: 'desk',
            motion: 'zoom-in',
            badge: 'REMIX',
          },
        ],
        share: opts.share,
        createdAt: new Date().toISOString(),
        durationSec: Math.max(2, Math.round((opts.trimEnd - opts.trimStart) / opts.playbackRate)),
        hasExportedVideo: true,
        overlayTop: opts.overlayTop,
        overlayBottom: opts.overlayBottom,
        captionSegments: opts.segments,
      };
      await saveExportedBlob(newProj.id, blob);
      const url = URL.createObjectURL(blob);
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setExportedVideoBlob(blob);
      setExportedExt(ext);
      setExportedVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      triggerDownload(url, newProj.title, ext);
      showToast('Video remix selesai diexport & diunduh!');
      setActiveTab('share');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengekspor video remix.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleUseTemplate = (tpl: ReadyTemplateVideo) => {
    const proj = templateToProject(tpl, creatorHandle);
    proj.id = `proj-${tpl.id}-${Date.now()}`;
    setProjects((prev) => [proj, ...prev]);
    setActiveProjectId(proj.id);
    setVoiceoverBlob(null);
    setActiveTab('studio');
    showToast(`Template "${tpl.title}" siap diedit!`);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteExportedBlob(id);
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (id === activeProjectId && remaining.length > 0) {
        setActiveProjectId(remaining[0].id);
      }
      return remaining.length > 0
        ? remaining
        : [templateToProject(READY_TEMPLATES[0], creatorHandle)];
    });
    showToast('Proyek dihapus dari koleksi.');
  };

  const handleRedownloadProject = async (id: string) => {
    const proj = projects.find((p) => p.id === id);
    const blob = await loadExportedBlob(id);
    if (!blob || !proj) {
      showToast('File video belum dirender. Buka proyek lalu klik Render.');
      return;
    }
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    const url = URL.createObjectURL(blob);
    triggerDownload(url, proj.title, ext);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof Clapperboard }> = [
    { id: 'studio', label: 'Studio', shortLabel: 'Buat', icon: Clapperboard },
    { id: 'remix', label: 'Remix Video', shortLabel: 'Remix', icon: Film },
    { id: 'library', label: 'Koleksi', shortLabel: 'Koleksi', icon: FolderKanban },
    { id: 'share', label: 'Bagikan', shortLabel: 'Bagikan', icon: Share2 },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10] text-[#F4F5F7]">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0B0D10]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            KreatorFrame
          </button>

          {/* Zone 2: 4 single-line nav links (desktop) */}
          <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white' : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#F97316]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <button
            type="button"
            onClick={() => void handleExportStoryboard()}
            disabled={isExporting}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#F97316] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#EA580C] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExporting ? `Merender ${Math.round(exportProgress * 100)}%` : 'Export Video'}
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-12 lg:pt-7">
        {activeTab === 'studio' && (
          <PromptStudioView
            project={activeProject}
            onChangeProject={updateActiveProject}
            onGenerateFromPrompt={handleGenerateFromPrompt}
            isGenerating={isGenerating}
            genError={genError}
            voiceoverBlob={voiceoverBlob}
            onGenerateVoiceover={handleGenerateVoiceover}
            isGeneratingVoice={isGeneratingVoice}
            voiceError={voiceError}
            onExport={() => void handleExportStoryboard()}
            isExporting={isExporting}
            exportProgress={exportProgress}
            onGoShare={() => setActiveTab('share')}
          />
        )}

        {activeTab === 'remix' && (
          <RemixStudioView
            creatorHandle={creatorHandle}
            onUseTemplateAsStoryboard={handleUseTemplate}
            onExportUploadedVideo={handleExportUploadedRemix}
            isExporting={isExporting}
            exportProgress={exportProgress}
            onGoShare={() => setActiveTab('share')}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            projects={projects}
            activeProjectId={activeProject.id}
            onOpenProject={(proj) => {
              setActiveProjectId(proj.id);
              setVoiceoverBlob(null);
              setActiveTab('studio');
            }}
            onShareProject={(proj) => {
              setActiveProjectId(proj.id);
              setActiveTab('share');
            }}
            onDeleteProject={(id) => void handleDeleteProject(id)}
            onDownloadProject={(id) => void handleRedownloadProject(id)}
            onGoCreate={() => setActiveTab('studio')}
          />
        )}

        {activeTab === 'share' && (
          <ShareView
            project={activeProject}
            exportedVideoUrl={exportedVideoUrl}
            exportedVideoBlob={exportedVideoBlob}
            exportedExt={exportedExt}
            onExportNow={() => void handleExportStoryboard()}
            isExporting={isExporting}
            exportProgress={exportProgress}
            onUpdateShare={(share) => updateActiveProject({ ...activeProject, share })}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden border-t border-white/8 py-5 lg:block">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 text-xs text-neutral-500">
          <span>KreatorFrame · Studio Konten Kreator Web & App</span>
          <span>Siap untuk Facebook, YouTube, Instagram, TikTok, WhatsApp & X</span>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (< 1024px) */}
      <nav
        aria-label="Navigasi aplikasi mobile"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0B0D10]/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-15 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#F97316]' : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium tracking-tight">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 max-w-xs rounded-xl border border-white/15 bg-[#191E26] px-4 py-3 text-xs font-medium text-white shadow-2xl lg:bottom-6 lg:right-6"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
