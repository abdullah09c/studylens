import { useState, useEffect } from 'react'
import { streamAI } from '@/lib/api'
import type { SummaryStyle } from '@/types'
import { idbGet, idbSet } from '@/lib/storage'
import ReactMarkdown from 'react-markdown'

interface SummaryTabProps {
  extractedText:   string
  pdfName:         string
  isLoaded:        boolean
  currentPage:     number
  getPageText:     (pageNum: number) => Promise<string>
}

// Shows which context was used for the summary
type ContextSource = 'page' | 'topic'

export function SummaryTab({
  extractedText,
  pdfName,
  isLoaded,
  currentPage,
  getPageText,
}: SummaryTabProps) {
  const [topic,   setTopic]   = useState('')
  const [style,   setStyle]   = useState<SummaryStyle>('detailed')
  const [loading, setLoading] = useState(false)
  const [result,  setResult]  = useState('')
  const [error,   setError]   = useState('')
  const [ctxSource, setCtxSource] = useState<ContextSource | null>(null)
  const [ctxDesc,   setCtxDesc]   = useState('')
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    idbGet('ai_state_summary').then(rec => {
      if (rec) {
        if (rec.topic !== undefined) setTopic(rec.topic)
        if (rec.style !== undefined) setStyle(rec.style)
        if (rec.result !== undefined) setResult(rec.result)
        if (rec.ctxSource !== undefined) setCtxSource(rec.ctxSource)
        if (rec.ctxDesc !== undefined) setCtxDesc(rec.ctxDesc)
      }
      setIsReady(true)
    })
  }, [])

  useEffect(() => {
    if (!isReady) return
    idbSet('ai_state_summary', { topic, style, result, ctxSource, ctxDesc })
  }, [topic, style, result, ctxSource, ctxDesc, isReady])

  const styleMap: Record<SummaryStyle, string> = {
    concise:  'Write a concise bullet-point summary. Max 10 bullets. Be brief.',
    detailed: 'Write a detailed, well-structured summary with sections and paragraphs.',
    exam:     'Write an exam-ready summary: key definitions, important facts, formulas if any, and 5 potential exam questions at the end.',
    eli5:     "Explain this like I'm 15 years old. Simple language, real-world analogies. No jargon.",
  }

  // ── Context resolution ────────────────────────────────────────────
  // Rule: topic typed → use full extractedText, AI focuses by instruction
  //       topic empty → use CURRENT PAGE text only (token-efficient!)
  const resolveContext = async (): Promise<{ context: string; topicLine: string }> => {
    const hasTopic = topic.trim().length > 0

    if (hasTopic) {
      setCtxSource('topic')
      setCtxDesc(`"${topic.trim()}"`)
      return {
        context:   extractedText.slice(0, 12000),
        topicLine: `Summarize ONLY the parts related to: "${topic}". Ignore unrelated content.`,
      }
    }

    // No topic — send only the current page
    const pageText = await getPageText(currentPage)
    setCtxSource('page')
    setCtxDesc(`page ${currentPage}`)
    return {
      context:   pageText,
      topicLine: `Summarize the content of this page completely.`,
    }
  }

  const generate = async () => {
    if (!isLoaded) { setError('Open a PDF first!'); return }
    setLoading(true)
    setError('')
    setResult('')
    setCtxSource(null)

    const { context, topicLine } = await resolveContext()

    const prompt = `You are an expert academic summarizer. ${topicLine}

${styleMap[style]}

PDF "${pdfName}":
${context}

Provide the summary now:`

    try {
      await streamAI(prompt, (currentText) => {
        setResult(currentText)
      })
    } catch (e) {
      setError(`Failed: ${(e as Error).message}`)
    }
    setLoading(false)
  }

  return (
    <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3.5 scrollbar-thin scrollbar-thumb-border2">

      <div>
        <p className="font-serif text-[17px] text-ink">AI Summary</p>
        <p className="text-xs text-muted leading-relaxed mt-1">
          Summarize a specific topic or let AI summarize the current page.
        </p>
      </div>

      {/* Context hint */}
      <div className="flex items-center gap-2 p-2.5 bg-surface2 rounded-lg border border-border text-xs text-muted leading-relaxed">
        <span className="text-base shrink-0">💡</span>
        <span>
          {topic.trim()
            ? <>Will summarize <strong className="text-accent">"{topic.trim()}"</strong> from the full document.</>
            : isLoaded
              ? <>No topic → will summarize <strong className="text-green">page {currentPage}</strong> only. Type a topic to change this.</>
              : 'Open a PDF to generate a summary.'}
        </span>
      </div>

      {/* Topic input */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
          Topic to summarize{' '}
          <span className="text-muted2 font-normal normal-case tracking-normal">(empty = current page)</span>
        </label>
        <input
          type="text" value={topic} onChange={e => setTopic(e.target.value)}
          placeholder="e.g. Introduction, Chapter 2, Neural Networks…"
          className="w-full bg-bg border border-border2 rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent transition-colors placeholder:text-muted2"
        />
      </div>

      {/* Current page indicator when no topic */}
      {isLoaded && !topic.trim() && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted">Will use:</span>
          <span className="px-2 py-0.5 rounded-full bg-green/[0.08] border border-green/30 text-green font-semibold text-[11px]">
            📄 Page {currentPage}
          </span>
        </div>
      )}

      {/* Style selector */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">Style</label>
        <select
          value={style}
          onChange={e => setStyle(e.target.value as SummaryStyle)}
          className="w-full bg-bg border border-border2 rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent transition-colors cursor-pointer"
        >
          <option value="concise">Concise — Short bullet points</option>
          <option value="detailed">Detailed — Full explanation</option>
          <option value="exam">Exam-Ready — Key facts + definitions</option>
          <option value="eli5">Simple — Explain like I'm 15</option>
        </select>
      </div>

      {error && <p className="text-red text-xs">{error}</p>}

      <button
        onClick={() => void generate()}
        disabled={loading || !isLoaded}
        className="w-full py-3 rounded-[9px] bg-accent text-bg font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 hover:-translate-y-px transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
      >
        {loading
          ? <><span className="w-4 h-4 border-2 border-bg/30 border-t-bg rounded-full animate-spin" />Summarizing…</>
          : '📝 Generate Summary'}
      </button>

      {/* Placeholder */}
      {!result && !loading && (
        <div className="flex flex-col items-center justify-center gap-2.5 py-8 text-center text-muted2 text-sm">
          <span className="text-3xl opacity-40">✨</span>
          <p>
            {isLoaded
              ? `Ready to summarize page ${currentPage}. Type a topic to focus on something specific.`
              : 'Open a PDF to get started.'}
          </p>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="flex flex-col gap-2">
          {/* Context badge above result */}
          {ctxSource && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>Summarized from:</span>
              <span className={`
                px-2 py-0.5 rounded-full font-semibold text-[11px] border
                ${ctxSource === 'page'
                  ? 'bg-green/[0.08] border-green/30 text-green'
                  : 'bg-accent/[0.08] border-accent-dim text-accent'}
              `}>
                {ctxSource === 'page' ? `📄 ${ctxDesc}` : `🎯 ${ctxDesc}`}
              </span>
            </div>
          )}
          <div className="bg-bg border border-border rounded-[9px] p-3.5 text-sm leading-[1.75] text-ink markdown-body animate-msgIn">
            <ReactMarkdown>{result}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  )
}
