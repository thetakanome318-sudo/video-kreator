import type { StudioProject } from '../types/studio';

const PROJECTS_KEY = 'kreatorframe_projects_v1';
const HANDLE_KEY = 'kreatorframe_handle_v1';
const DB_NAME = 'kreatorframe_media_db';
const STORE_NAME = 'exports';

export function loadSavedProjects(): StudioProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistProjects(projects: StudioProject[]): void {
  try {
    // Strip large temporary data URLs before persisting to localStorage
    const sanitized = projects.slice(0, 30).map((p) => ({
      ...p,
      scenes: p.scenes.map((s) => ({
        ...s,
        customImageUrl:
          s.customImageUrl && s.customImageUrl.startsWith('data:') ? undefined : s.customImageUrl,
      })),
    }));
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore storage quota overflow cleanly
  }
}

export function loadCreatorHandle(): string {
  try {
    return localStorage.getItem(HANDLE_KEY) || '@kreatorframe';
  } catch {
    return '@kreatorframe';
  }
}

export function persistCreatorHandle(handle: string): void {
  try {
    localStorage.setItem(HANDLE_KEY, handle.trim() || '@kreatorframe');
  } catch {
    // ignore
  }
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveExportedBlob(projectId: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable in private sandbox; keep in memory
  }
}

export async function loadExportedBlob(projectId: string): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(projectId);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function deleteExportedBlob(projectId: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}
