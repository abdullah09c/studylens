// ─── PDF ────────────────────────────────────────────────────────────────────

export interface PDFState {
  name: string
  totalPages: number
  currentPage: number
  zoomLevel: number
  extractedText: string
  isLoaded: boolean
}

// ─── Storage ─────────────────────────────────────────────────────────────────

export type StorageEngine = 'fsa' | 'idb'

export interface IDBRecord {
  id: string
  name: string
  text: string
  savedAt: number
  // FSA engine: stores file handle only
  handle?: FileSystemFileHandle
  // IDB engine: stores full binary
  buffer?: ArrayBuffer
  size?: number
}

// ─── AI ──────────────────────────────────────────────────────────────────────

export type TabId = 'qa' | 'quiz' | 'summary'

export interface ChatMessage {
  id: string
  role: 'user' | 'ai'
  text: string
}

export interface QuizQuestion {
  q: string
  opts: string[]
  ans: number
  exp: string
}

export type QuizDifficulty = 'easy' | 'medium' | 'hard'
export type SummaryStyle   = 'concise' | 'detailed' | 'exam' | 'eli5'

// ─── API ─────────────────────────────────────────────────────────────────────

export interface AIRequestBody {
  prompt: string
  model?: string
  stream?: boolean
}

export interface AIResponseBody {
  result: string
  error?: string
}
