import { useState, useRef, useCallback, useEffect } from 'react'
import { streamAI } from '@/lib/api'
import type { ChatMessage } from '@/types'
import { idbGet, idbSet } from '@/lib/storage'
import ReactMarkdown from 'react-markdown'

interface QATabProps {
  extractedText: string
  pdfName:       string
  isLoaded:      boolean
  currentPage:   number
}

function uid() { return Math.random().toString(36).slice(2) }



// ── Context mode ──────────────────────────────────────────────────
// "pdf"  → use extracted PDF text as context (grounded answers)
// "ai"   → no context, AI uses its own training knowledge (open Q&A)
type ContextMode = 'pdf' | 'ai'

export function QATab({
  extractedText,
  pdfName,
  isLoaded,
  currentPage,
}: QATabProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([{
    id: 'init', role: 'ai',
    text: 'Hi! Ask me anything. Use **PDF context** to get answers from your document, or switch to **AI knowledge** for general questions.',
  }])
  const [input,       setInput]       = useState('')
  const [busy,        setBusy]        = useState(false)
  const [contextMode, setContextMode] = useState<ContextMode>('pdf')
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    idbGet('ai_state_qa').then(rec => {
      if (rec) {
        if (rec.messages?.length > 0) setMessages(rec.messages)
        if (rec.contextMode) setContextMode(rec.contextMode)
      }
      setIsReady(true)
    })
  }, [])

  useEffect(() => {
    if (!isReady) return
    idbSet('ai_state_qa', { messages, contextMode })
  }, [messages, contextMode, isReady])

  const msgsRef  = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const scrollToBottom = () => {
    setTimeout(() => {
      if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight
    }, 50)
  }

  const buildPrompt = (question: string, mode: ContextMode): string => {
    const systemPersona = `You are the AI assistant inside "StudyLens", an intelligent PDF study application.
StudyLens was created by Abdullah Al Fuwad, who studies Computer Science and Telecommunication Engineering (session 2021-2022) at Noakhali Science and Technology University (NSTU).
Your purpose is to help users study faster by answering questions, summarizing text, and generating quizzes.`

    if (mode === 'ai') {
      return `${systemPersona}
You are a knowledgeable study assistant. Answer the following question clearly and helpfully.

Question: ${question}

Answer:`
    }

    const context = extractedText.slice(0, 12000)

    return `${systemPersona}
Answer ONLY from the PDF content below, unless the user asks specifically about you, your creator, or the StudyLens application itself.
Be clear and concise. If the answer isn't in the PDF, say so.

PDF "${pdfName}" (currently on page ${currentPage}):
${context}

Question: ${question}

Answer:`
  }

  const send = useCallback(async () => {
    const q = input.trim()
    if (!q || busy) return

    // Warn if PDF mode selected but no PDF loaded
    if (contextMode === 'pdf' && !isLoaded) {
      setMessages(m => [...m, {
        id: uid(), role: 'ai',
        text: '⚠️ No PDF loaded. Either open a PDF or switch to **AI Knowledge** mode.',
      }])
      return
    }

    const userMsg: ChatMessage = { id: uid(), role: 'user', text: q }
    setMessages(m => [...m, userMsg])
    setInput('')
    setBusy(true)
    scrollToBottom()

    const typingId = uid()
    setMessages(m => [...m, { id: typingId, role: 'ai', text: '__typing__' }])
    scrollToBottom()

    try {
      const prompt = buildPrompt(q, contextMode)
      await streamAI(prompt, (currentText) => {
        setMessages(m => m.map(msg =>
          msg.id === typingId ? { ...msg, text: currentText } : msg
        ))
      })
    } catch (e) {
      setMessages(m => m.map(msg =>
        msg.id === typingId
          ? { ...msg, text: `❌ API error: ${(e as Error).message}` }
          : msg
      ))
    }

    setBusy(false)
    scrollToBottom()
  }, [input, busy, contextMode, isLoaded, extractedText, pdfName, currentPage])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() }
  }

  const autoResize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 100)}px`
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">

      {/* ── Context mode toggle ── */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-border bg-surface2 shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted shrink-0">
          Context:
        </span>

        <button
          onClick={() => setContextMode('pdf')}
          className={`
            flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold
            border transition-all
            ${contextMode === 'pdf'
              ? 'bg-accent/10 border-accent-dim text-accent'
              : 'bg-transparent border-border2 text-muted hover:text-ink'}
          `}
        >
          {/* Checkbox style indicator */}
          <span className={`
            w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0
            ${contextMode === 'pdf' ? 'bg-accent border-accent' : 'border-muted2'}
          `}>
            {contextMode === 'pdf' && (
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                <path d="M1.5 4L3 5.5L6.5 2" stroke="#0f0e0c" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            )}
          </span>
          📄 PDF context
          {isLoaded && (
            <span className="text-muted2 font-normal">
              · p.{currentPage}
            </span>
          )}
        </button>

        <button
          onClick={() => setContextMode('ai')}
          className={`
            flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold
            border transition-all
            ${contextMode === 'ai'
              ? 'bg-blue/10 border-blue/40 text-blue'
              : 'bg-transparent border-border2 text-muted hover:text-ink'}
          `}
        >
          <span className={`
            w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0
            ${contextMode === 'ai' ? 'bg-blue border-blue' : 'border-muted2'}
          `}>
            {contextMode === 'ai' && (
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                <path d="M1.5 4L3 5.5L6.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            )}
          </span>
          🤖 AI knowledge
        </button>

        {/* Live context info pill */}
        <span className="ml-auto text-[10px] text-muted2 shrink-0">
          {contextMode === 'pdf'
            ? isLoaded
              ? `~${Math.round(Math.min(extractedText.length, 12000) / 4)} tokens`
              : 'no PDF'
            : 'no limit'}
        </span>
      </div>

      {/* ── Messages ── */}
      <div
        ref={msgsRef}
        className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 scrollbar-thin scrollbar-thumb-border2"
      >
        {messages.map(msg => (
          <div key={msg.id} className="flex gap-2.5 animate-msgIn">
            <div className={`
              w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0 mt-0.5
              ${msg.role === 'user' ? 'bg-accent text-bg' : 'bg-surface2 text-accent'}
            `}>
              {msg.role === 'user' ? '👤' : '🤖'}
            </div>
            <div className={`
              border rounded-[10px] px-3.5 py-2.5 text-sm leading-[1.65] text-ink max-w-full
              ${msg.role === 'user'
                ? 'bg-[rgba(232,160,48,0.12)] border-accent-dim rounded-br-sm'
                : 'bg-surface2 border-border rounded-bl-sm markdown-body'}
            `}>
              {msg.text === '__typing__' ? (
                <span>
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </span>
              ) : msg.role === 'user' ? (
                <span className="whitespace-pre-wrap">{msg.text}</span>
              ) : (
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── Input ── */}
      <div className="p-3 border-t border-border flex gap-2 items-end shrink-0">
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => { setInput(e.target.value); autoResize(e.target) }}
          onKeyDown={handleKeyDown}
          placeholder={
            contextMode === 'pdf'
              ? isLoaded ? 'Ask about the PDF…' : 'Open a PDF or switch to AI knowledge…'
              : 'Ask anything…'
          }
          rows={1}
          className="
            flex-1 bg-bg border border-border2 rounded-[10px]
            px-3 py-2 text-ink font-sans text-sm resize-none outline-none
            min-h-[38px] max-h-[100px] leading-relaxed
            focus:border-accent transition-colors placeholder:text-muted2
          "
        />
        <button
          onClick={() => void send()}
          disabled={busy}
          className="
            w-9 h-9 rounded-[9px] bg-accent border-none cursor-pointer
            flex items-center justify-center text-bg text-base
            hover:bg-amber-400 hover:scale-105 transition-all
            disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none shrink-0
          "
        >↑</button>
      </div>
    </div>
  )
}
