import { useCallback } from 'react'
import { USE_FSA, idbSet, idbGet, idbDelete } from '@/lib/storage'

// Extend FileSystemFileHandle with queryPermission which exists at runtime
// but is missing from older @types/wicg-file-system-access type definitions
interface FileSystemFileHandleWithPermission extends FileSystemFileHandle {
  queryPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
}

export interface UseStorageReturn {
  persistPDF:  (buffer: ArrayBuffer, name: string, text: string, handle?: FileSystemFileHandle) => Promise<void>
  restorePDF:  () => Promise<{ buffer: ArrayBuffer; name: string; text: string } | null>
  clearCache:  () => Promise<void>
  openFileFSA: () => Promise<{ buffer: ArrayBuffer; name: string; handle: FileSystemFileHandle } | null>
  openFileIDB: (file: File) => Promise<{ buffer: ArrayBuffer; name: string }>
}

export function useStorage(): UseStorageReturn {

  const persistPDF = useCallback(async (
    buffer: ArrayBuffer,
    name: string,
    text: string,
    handle?: FileSystemFileHandle,
  ) => {
    if (USE_FSA && handle) {
      await idbSet('fsa', { handle, name, text, savedAt: Date.now() })
    } else {
      await idbSet('idb', {
        buffer: buffer.slice(0),
        name, text,
        size: buffer.byteLength,
        savedAt: Date.now(),
      })
    }
  }, [])

  const restorePDF = useCallback(async () => {
    try {
      if (USE_FSA) {
        const saved = await idbGet('fsa')
        if (!saved?.handle) return null

        // Cast to extended interface that includes queryPermission
        const handle = saved.handle as FileSystemFileHandleWithPermission
        const perm = await handle.queryPermission({ mode: 'read' })
        if (perm !== 'granted') return null

        const file   = await handle.getFile()
        const buffer = await file.arrayBuffer()
        return { buffer, name: saved.name, text: saved.text }
      } else {
        const saved = await idbGet('idb')
        if (!saved?.buffer) return null
        return { buffer: saved.buffer, name: saved.name, text: saved.text }
      }
    } catch {
      return null
    }
  }, [])

  const clearCache = useCallback(async () => {
    await idbDelete('fsa')
    await idbDelete('idb')
    await idbDelete('ai_state_qa')
    await idbDelete('ai_state_quiz')
    await idbDelete('ai_state_summary')
  }, [])

  const openFileFSA = useCallback(async () => {
    try {
      // Cast window to unknown first to safely access showOpenFilePicker
      type ShowOpenFilePicker = (opts: object) => Promise<FileSystemFileHandle[]>
      const win = window as unknown as { showOpenFilePicker: ShowOpenFilePicker }
      const [handle] = await win.showOpenFilePicker({
        types: [{ description: 'PDF Files', accept: { 'application/pdf': ['.pdf'] } }],
        multiple: false,
      })

      // Cast to extended handle so we can call requestPermission later if needed
      const extHandle = handle as FileSystemFileHandleWithPermission
      const file   = await extHandle.getFile()
      const buffer = await file.arrayBuffer()
      return { buffer, name: file.name.replace(/\.pdf$/i, ''), handle: extHandle }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return null
      throw e
    }
  }, [])

  const openFileIDB = useCallback(async (file: File) => {
    const buffer = await file.arrayBuffer()
    return { buffer: buffer.slice(0), name: file.name.replace(/\.pdf$/i, '') }
  }, [])

  return { persistPDF, restorePDF, clearCache, openFileFSA, openFileIDB }
}
