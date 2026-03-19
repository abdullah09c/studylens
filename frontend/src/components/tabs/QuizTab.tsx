import { useState, useEffect } from 'react'
import { callAI } from '@/lib/api'
import type { QuizQuestion, QuizDifficulty } from '@/types'
import { idbGet, idbSet } from '@/lib/storage'

interface QuizTabProps {
  extractedText:   string
  pdfName:         string
  isLoaded:        boolean
  currentPage:     number
  totalPages:      number
  getPageText:     (pageNum: number) => Promise<string>
}

type QuizState = 'setup' | 'active' | 'done'

const LETTERS = ['A', 'B', 'C', 'D'] as const

// ── Context source indicator ─────────────────────────────────────
interface ContextBadgeProps {
  source: 'page' | 'topic' | 'full'
  page?:  number
  topic?: string
}
function ContextBadge({ source, page, topic }: ContextBadgeProps) {
  const map = {
    page:  { label: `Current page (p.${page})`, color: 'text-green border-green/40 bg-green/[0.06]' },
    topic: { label: `Topic: "${topic}"`,         color: 'text-accent border-accent-dim bg-accent/[0.06]' },
    full:  { label: 'Full document',             color: 'text-blue border-blue/40 bg-blue/[0.06]' },
  }
  const { label, color } = map[source]
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${color}`}>
      📎 {label}
    </span>
  )
}

export function QuizTab({
  extractedText,
  pdfName,
  isLoaded,
  currentPage,
  totalPages,
  getPageText,
}: QuizTabProps) {
  const [state,      setState]     = useState<QuizState>('setup')
  const [topic,      setTopic]     = useState('')
  const [count,      setCount]     = useState(10)
  const [difficulty, setDiff]      = useState<QuizDifficulty>('medium')
  const [loading,    setLoading]   = useState(false)
  const [questions,  setQuestions] = useState<QuizQuestion[]>([])
  const [answered,   setAnswered]  = useState<Record<number, number>>({})
  const [error,      setError]     = useState('')
  const [contextUsed, setCtxUsed] = useState<ContextBadgeProps | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    idbGet('ai_state_quiz').then(rec => {
      if (rec) {
        if (rec.state) setState(rec.state)
        if (rec.topic !== undefined) setTopic(rec.topic)
        if (rec.count !== undefined) setCount(rec.count)
        if (rec.difficulty) setDiff(rec.difficulty)
        if (rec.questions) setQuestions(rec.questions)
        if (rec.answered) setAnswered(rec.answered)
        if (rec.contextUsed !== undefined) setCtxUsed(rec.contextUsed)
      }
      setIsReady(true)
    })
  }, [])

  useEffect(() => {
    if (!isReady) return
    idbSet('ai_state_quiz', { state, topic, count, difficulty, questions, answered, contextUsed })
  }, [state, topic, count, difficulty, questions, answered, contextUsed, isReady])

  const diffMap: Record<QuizDifficulty, string> = {
    easy:   'basic recall and definitions',
    medium: 'conceptual understanding and explanation',
    hard:   'critical analysis, application, and comparison',
  }

  // ── Decide context based on user input ───────────────────────────
  // Rule: topic typed → use full text filtered by topic instruction
  //       topic empty → use CURRENT PAGE only (efficient!)
  const resolveContext = async (): Promise<{ context: string; badge: ContextBadgeProps }> => {
    const hasTopic = topic.trim().length > 0

    if (hasTopic) {
      // Topic typed — send full text, AI focuses via instruction
      return {
        context: extractedText.slice(0, 12000),
        badge: { source: 'topic', topic: topic.trim() },
      }
    }

    // No topic — send only current page text
    const pageText = await getPageText(currentPage)
    return {
      context: pageText,
      badge: { source: 'page', page: currentPage },
    }
  }

  const generate = async () => {
    if (!isLoaded) { setError('Open a PDF first!'); return }
    setLoading(true)
    setError('')

    const { context, badge } = await resolveContext()
    setCtxUsed(badge)

    const topicLine = topic.trim()
      ? `Focus ONLY on the topic: "${topic}".`
      : `Generate questions from the page content shown.`

    const prompt = `You are a quiz generator. Create exactly ${count} multiple-choice questions.
${topicLine}
Difficulty: ${diffMap[difficulty]}.

PDF "${pdfName}":
${context}

Return ONLY a valid JSON array, no markdown, no explanation:
[{"q":"Question?","opts":["Option A","Option B","Option C","Option D"],"ans":0,"exp":"Explanation."}]
"ans" is the 0-based index of the correct option.`

    try {
      const raw   = await callAI(prompt, 'json')
      const match = raw.match(/\[[\s\S]*\]/)
      if (!match) throw new Error('No JSON array found in response')
      const parsed = JSON.parse(match[0]) as QuizQuestion[]
      setQuestions(parsed)
      setAnswered({})
      setState('active')
    } catch (e) {
      setError(`Failed: ${(e as Error).message}`)
    }
    setLoading(false)
  }

  const handleAnswer = (qi: number, chosen: number) => {
    if (answered[qi] !== undefined) return
    const next = { ...answered, [qi]: chosen }
    setAnswered(next)
    if (Object.keys(next).length === questions.length) setState('done')
  }

  const correctCount = questions.filter((q, i) => answered[i] === q.ans).length

  const reset = () => {
    setState('setup')
    setQuestions([])
    setAnswered({})
    setError('')
    setCtxUsed(null)
  }

  // ── Setup screen ─────────────────────────────────────────────────
  if (state === 'setup') return (
    <div className="flex-1 overflow-y-auto p-3.5 scrollbar-thin scrollbar-thumb-border2">
      <div className="flex flex-col gap-3.5">
        <div>
          <p className="font-serif text-[17px] text-ink">Generate a Quiz</p>
          <p className="text-xs text-muted leading-relaxed mt-1">
            AI creates questions from your PDF.
          </p>
        </div>

        {/* Context hint */}
        <div className="flex items-center gap-2 p-2.5 bg-surface2 rounded-lg border border-border text-xs text-muted leading-relaxed">
          <span className="text-base shrink-0">💡</span>
          <span>
            {topic.trim()
              ? <>Will use <strong className="text-accent">full document</strong> focused on your topic.</>
              : isLoaded
                ? <>No topic → will quiz from <strong className="text-green">page {currentPage}</strong> only. Type a topic to change this.</>
                : 'Open a PDF to generate a quiz.'}
          </span>
        </div>

        <Field label="Focus Topic" hint="(empty = use current page)">
          <input
            type="text" value={topic} onChange={e => setTopic(e.target.value)}
            placeholder="e.g. Chapter 3, Photosynthesis…"
            className="w-full bg-bg border border-border2 rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent transition-colors placeholder:text-muted2"
          />
        </Field>

        {/* Page range quick-select */}
        {isLoaded && !topic.trim() && (
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Current page:</span>
            <span className="font-mono font-bold text-green">{currentPage} / {totalPages}</span>
            <span className="text-muted2">← this page will be used</span>
          </div>
        )}

        <Field label="Questions">
          <select value={count} onChange={e => setCount(Number(e.target.value))}
            className="w-full bg-bg border border-border2 rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent transition-colors cursor-pointer">
            <option value={5}>5 Questions</option>
            <option value={10}>10 Questions</option>
            <option value={15}>15 Questions</option>
          </select>
        </Field>

        <Field label="Difficulty">
          <select value={difficulty} onChange={e => setDiff(e.target.value as QuizDifficulty)}
            className="w-full bg-bg border border-border2 rounded-lg px-3 py-2 text-sm text-ink outline-none focus:border-accent transition-colors cursor-pointer">
            <option value="easy">Easy — Basic recall</option>
            <option value="medium">Medium — Understanding</option>
            <option value="hard">Hard — Analysis & application</option>
          </select>
        </Field>

        {error && <p className="text-red text-xs">{error}</p>}

        <button
          onClick={() => void generate()}
          disabled={loading || !isLoaded}
          className="w-full py-3 rounded-[9px] bg-accent text-bg font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 hover:-translate-y-px transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none mt-1"
        >
          {loading ? <><Spinner />Generating…</> : '⚡ Generate Quiz'}
        </button>
      </div>
    </div>
  )

  // ── Active quiz ──────────────────────────────────────────────────
  return (
    <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-4 scrollbar-thin scrollbar-thumb-border2">

      {/* Score + context badge */}
      {state === 'done' && (
        <div className="bg-surface2 border border-border rounded-xl p-4 text-center">
          <div className="font-serif text-[42px] font-semibold text-accent leading-none">
            {correctCount}/{questions.length}
          </div>
          <p className="text-xs text-muted mt-1">Correct answers</p>
          {contextUsed && (
            <div className="flex justify-center mt-2">
              <ContextBadge {...contextUsed} />
            </div>
          )}
          <button onClick={reset}
            className="mt-2.5 px-5 py-2 rounded-lg bg-transparent border border-accent-dim text-accent text-sm font-semibold hover:bg-[rgba(232,160,48,0.12)] transition-colors">
            ↺ New Quiz
          </button>
        </div>
      )}

      {/* Context badge at top of active quiz */}
      {state === 'active' && contextUsed && (
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>Context used:</span>
          <ContextBadge {...contextUsed} />
        </div>
      )}

      {/* Questions */}
      {questions.map((q, qi) => {
        const userChoice = answered[qi]
        const isAnswered = userChoice !== undefined
        return (
          <div key={qi}
            className="bg-surface2 border border-border rounded-xl p-3.5 animate-msgIn"
            style={{ animationDelay: `${qi * 0.06}s` }}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-accent mb-2">
              Q{qi + 1} / {questions.length}
            </p>
            <p className="text-[13.5px] font-medium leading-[1.5] text-ink mb-3">{q.q}</p>
            <div className="flex flex-col gap-1.5">
              {q.opts.map((opt, oi) => {
                const isCorrect = oi === q.ans
                const isChosen  = oi === userChoice
                let cls = 'border-border2 bg-bg text-muted'
                if (isAnswered) {
                  if (isCorrect)     cls = 'border-green bg-green/10 text-green'
                  else if (isChosen) cls = 'border-red bg-red/10 text-red'
                }
                return (
                  <button key={oi}
                    onClick={() => handleAnswer(qi, oi)}
                    disabled={isAnswered}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-sm text-left transition-all ${cls} ${!isAnswered ? 'hover:border-accent-dim hover:text-ink hover:bg-[rgba(232,160,48,0.12)]' : ''} disabled:cursor-default`}
                  >
                    <span className="w-[22px] h-[22px] rounded-[5px] border border-current flex items-center justify-center text-[11px] font-bold shrink-0">
                      {LETTERS[oi]}
                    </span>
                    <span>{opt}</span>
                  </button>
                )
              })}
            </div>
            {isAnswered && (
              <div className="mt-2.5 p-2.5 bg-bg rounded-lg border-l-[3px] border-accent text-xs text-muted leading-relaxed animate-msgIn">
                💡 {q.exp}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}{' '}
        {hint && <span className="text-muted2 font-normal normal-case tracking-normal">{hint}</span>}
      </label>
      {children}
    </div>
  )
}

function Spinner() {
  return <span className="w-4 h-4 border-2 border-bg/30 border-t-bg rounded-full animate-spin inline-block" />
}
