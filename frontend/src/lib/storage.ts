import type { IDBRecord, StorageEngine } from '@/types'

const DB_NAME = 'StudyLensDB'
const DB_VER  = 2
const STORE   = 'data'

// Detect which storage engine to use
// FSA (File System Access API) = Chrome/Edge desktop only
export const USE_FSA: boolean =
  typeof window !== 'undefined' &&
  typeof (window as Window & typeof globalThis & { showOpenFilePicker?: unknown }).showOpenFilePicker === 'function'

export const STORAGE_ENGINE: StorageEngine = USE_FSA ? 'fsa' : 'idb'

// ─── DB helpers ───────────────────────────────────────────────────────────────

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER)
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result)
    req.onerror   = () => reject(req.error)
  })
}

export async function idbSet(id: string, data: Omit<IDBRecord, 'id'>): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ id, ...data })
    tx.oncomplete = () => resolve()
    tx.onerror    = () => reject(tx.error)
  })
}

export async function idbGet(id: string): Promise<IDBRecord | null> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(id)
    req.onsuccess = () => resolve((req.result as IDBRecord) ?? null)
    req.onerror   = () => reject(req.error)
  })
}

export async function idbDelete(id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror    = () => reject(tx.error)
  })
}
