// Real IndexedDB + Cache Storage persistence for Offline Videos and Outgoing Retry Queue

export interface OfflineVideoRecord {
  id: string;
  title: string;
  creatorHandle: string;
  mediaType: 'video' | 'image';
  mimeType: string;
  sizeBytes: number;
  savedAt: number;
  blob: Blob;
  posterUrl?: string;
}

export interface QueuedOutgoingItem {
  id: string;
  kind: 'message' | 'comment';
  targetId: string;
  payload: Record<string, unknown>;
  createdAt: number;
  retries: number;
  lastError?: string;
}

const DB_NAME = 'nylora_offline_vault_v1';
const DB_VERSION = 1;
const STORE_VIDEOS = 'offline_videos';
const STORE_QUEUE = 'outgoing_queue';

let dbPromise: Promise<IDBDatabase> | null = null;

function openVault(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser.'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_VIDEOS)) {
          db.createObjectStore(STORE_VIDEOS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error('Failed to open offline storage.'));
      };
    });
  }
  return dbPromise;
}

export async function saveMediaForOffline(params: {
  id: string;
  title: string;
  creatorHandle: string;
  url: string;
  mediaType: 'video' | 'image';
  posterUrl?: string;
}): Promise<OfflineVideoRecord> {
  const response = await fetch(params.url);
  if (!response.ok) {
    throw new Error(`Could not download media (${response.status})`);
  }
  const blob = await response.blob();
  const record: OfflineVideoRecord = {
    id: params.id,
    title: params.title,
    creatorHandle: params.creatorHandle,
    mediaType: params.mediaType,
    mimeType: blob.type || (params.mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
    sizeBytes: blob.size,
    savedAt: Date.now(),
    blob,
    posterUrl: params.posterUrl,
  };
  const db = await openVault();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_VIDEOS, 'readwrite');
    tx.objectStore(STORE_VIDEOS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save offline video.'));
  });
  return record;
}

export async function listOfflineMedia(): Promise<OfflineVideoRecord[]> {
  try {
    const db = await openVault();
    return await new Promise<OfflineVideoRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_VIDEOS, 'readonly');
      const req = tx.objectStore(STORE_VIDEOS).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as OfflineVideoRecord[];
        resolve(items.sort((a, b) => b.savedAt - a.savedAt));
      };
      req.onerror = () => reject(req.error || new Error('Failed to list offline media.'));
    });
  } catch {
    return [];
  }
}

export async function removeOfflineMedia(id: string): Promise<void> {
  const db = await openVault();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_VIDEOS, 'readwrite');
    tx.objectStore(STORE_VIDEOS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete offline video.'));
  });
}

export async function enqueueOutgoing(
  item: Omit<QueuedOutgoingItem, 'createdAt' | 'retries'>
): Promise<QueuedOutgoingItem> {
  const full: QueuedOutgoingItem = {
    ...item,
    createdAt: Date.now(),
    retries: 0,
  };
  const db = await openVault();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(full);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to queue outgoing message.'));
  });
  window.dispatchEvent(new CustomEvent('nylora-queue-updated'));
  return full;
}

export async function listOutgoingQueue(): Promise<QueuedOutgoingItem[]> {
  try {
    const db = await openVault();
    return await new Promise<QueuedOutgoingItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as QueuedOutgoingItem[];
        resolve(items.sort((a, b) => a.createdAt - b.createdAt));
      };
      req.onerror = () => reject(req.error || new Error('Failed to read queue.'));
    });
  } catch {
    return [];
  }
}

export async function removeOutgoingQueueItem(id: string): Promise<void> {
  const db = await openVault();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to remove queued item.'));
  });
  window.dispatchEvent(new CustomEvent('nylora-queue-updated'));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
