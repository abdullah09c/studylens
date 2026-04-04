import type { AIRequestBody, AIResponseBody } from '@/types'

// In dev: Vite proxies /api → localhost:3001
// In prod: VITE_API_URL points to your deployed Express backend
// import.meta.env is typed via vite/client — make sure vite/client is in tsconfig lib or referenced
declare const __VITE_API_URL__: string | undefined

// Safe access: Vite replaces import.meta.env at build time
// We use a try/catch to handle environments where it may not be defined
function getBaseURL(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const env = (import.meta as any).env as Record<string, string> | undefined
    return (env?.VITE_API_URL ?? '').trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

function getBackendAccessKey(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const env = (import.meta as any).env as Record<string, string> | undefined
    return env?.VITE_BACKEND_ACCESS_KEY ?? ''
  } catch {
    return ''
  }
}

const BASE = getBaseURL()
const BACKEND_ACCESS_KEY = getBackendAccessKey()
const CHAT_ENDPOINT = `${BASE}/api/chat`

function getAPIHeaders(): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'x-backend-key': BACKEND_ACCESS_KEY,
  }
}

export async function streamAI(prompt: string, onUpdate: (text: string) => void, format?: 'json' | 'text'): Promise<string> {
  const model = localStorage.getItem('studylens_model') || undefined
  const body: AIRequestBody = { prompt, model, stream: true, format }

  const res = await fetch(CHAT_ENDPOINT, {
    method: 'POST',
    headers: getAPIHeaders(),
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    let errText = await res.text()
    try { errText = JSON.parse(errText).error || errText } catch {}
    throw new Error(`API error ${res.status}: ${errText}`)
  }

  const reader = res.body?.getReader()
  if (!reader) throw new Error('No stream readable')

  const decoder = new TextDecoder()
  let fullText = ''
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() || '' // keep incomplete chunk

    for (const part of parts) {
      if (part.startsWith('data: ')) {
        try {
          const data = JSON.parse(part.slice(6))
          if (data.text) {
            fullText += data.text
            onUpdate(fullText)
          }
        } catch (e) {
          // ignore parse errors
        }
      }
    }
  }
  return fullText
}

export async function callAI(prompt: string, format?: 'json' | 'text'): Promise<string> {
  const model = localStorage.getItem('studylens_model') || undefined
  const body: AIRequestBody = { prompt, model, format }

  const res = await fetch(CHAT_ENDPOINT, {
    method:  'POST',
    headers: getAPIHeaders(),
    body:    JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`API error ${res.status}: ${text}`)
  }

  const data: AIResponseBody = await res.json()
  if (data.error) throw new Error(data.error)
  return data.result
}
