import type { GuideProject } from '../types/guide';
import { getScreenshotsForProject } from '../db/database';
import { exportBackupHtml } from './importerExporter';

/**
 * Backup of the project to a real file on disk, so nothing is lost if the browser data is cleared
 * or the computer restarts before the guide was exported.
 *
 * The user picks the file once (the picker opens in Downloads). After that the same file is overwritten
 * silently (File System Access API, Chrome/Edge). The file handle is remembered per project in IndexedDB.
 * Browsers without the API get a normal download when the user presses "Save" (no autosave there).
 */

export type BackupResult =
  | { ok: true; at: number; mode: 'file' | 'download' }
  | { ok: false; reason: 'cancelled' | 'needs-setup' | 'needs-permission' | 'error'; error?: unknown };

type FileHandle = {
  name: string;
  queryPermission(d: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(d: { mode: 'readwrite' }): Promise<PermissionState>;
  createWritable(): Promise<{ write(data: Blob | string): Promise<void>; close(): Promise<void> }>;
};

const DB_NAME = 'guidecast-backup';
const STORE = 'handles';

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadHandle(projectId: string): Promise<FileHandle | null> {
  try {
    const db = await openHandleDb();
    return await new Promise((resolve) => {
      const r = db.transaction(STORE).objectStore(STORE).get(projectId);
      r.onsuccess = () => resolve((r.result as FileHandle) || null);
      r.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function storeHandle(projectId: string, handle: FileHandle): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(handle, projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore: the backup still works for this session
  }
}

export function isFileBackupSupported(): boolean {
  return typeof (window as any).showSaveFilePicker === 'function';
}

/** 'none' = no file chosen yet, 'ready' = autosave can write, 'locked' = file known but the browser wants a click first */
export async function getBackupState(projectId: string): Promise<'none' | 'ready' | 'locked'> {
  const h = await loadHandle(projectId);
  if (!h) return 'none';
  try {
    return (await h.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'ready' : 'locked';
  } catch {
    return 'locked';
  }
}

function safeName(project: GuideProject): string {
  const raw = (project.titleEn || project.titleRu || project.pageTitle || 'guide').trim();
  const cleaned = raw
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '-')
    .slice(0, 50);
  return `GuideCast-backup-${cleaned || 'guide'}.html`;
}

const dataUrlCache = new Map<string, string>();
let saving = false;

/**
 * @param interactive true when called from a click: may open the file picker and ask for permission.
 *                    false for autosave: only writes silently, never prompts.
 * @param host window that got the click (the floating recorder is its own window)
 */
export async function saveBackup(
  project: GuideProject,
  opts: { interactive: boolean; host?: Window }
): Promise<BackupResult> {
  if (saving) return { ok: false, reason: 'error' };
  saving = true;
  try {
    const host = (opts.host || window) as any;
    let handle = await loadHandle(project.id);

    if (handle) {
      let perm: PermissionState = 'prompt';
      try {
        perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted' && opts.interactive) perm = await handle.requestPermission({ mode: 'readwrite' });
      } catch {
        perm = 'denied';
      }
      if (perm !== 'granted') {
        if (!opts.interactive) return { ok: false, reason: 'needs-permission' };
        handle = null; // permission refused or file gone: let the user pick again
      }
    }

    if (!handle) {
      if (!opts.interactive) return { ok: false, reason: 'needs-setup' };
      if (isFileBackupSupported()) {
        const picker = typeof host.showSaveFilePicker === 'function' ? host : window;
        try {
          handle = (await (picker as any).showSaveFilePicker({
            suggestedName: safeName(project),
            startIn: 'downloads',
            id: 'guidecast-backup',
            types: [{ description: 'GuideCast backup', accept: { 'text/html': ['.html'] } }],
          })) as FileHandle;
        } catch (err: any) {
          if (err?.name === 'AbortError') return { ok: false, reason: 'cancelled' };
          console.warn('Save picker failed, falling back to download:', err);
          handle = null;
        }
        if (handle) await storeHandle(project.id, handle);
      }
    }

    const screenshots = await getScreenshotsForProject(project.id);
    const html = await exportBackupHtml(project, screenshots, dataUrlCache);

    if (handle) {
      const w = await handle.createWritable();
      await w.write(new Blob([html], { type: 'text/html;charset=utf-8' }));
      await w.close();
      return { ok: true, at: Date.now(), mode: 'file' };
    }

    // No File System Access API: ordinary download
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName(project);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { ok: true, at: Date.now(), mode: 'download' };
  } catch (err) {
    console.error('Backup failed:', err);
    return { ok: false, reason: 'error', error: err };
  } finally {
    saving = false;
  }
}
