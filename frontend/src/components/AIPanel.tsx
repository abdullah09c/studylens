import { useState, useRef, useCallback, forwardRef } from 'react'
import { QATab }      from './tabs/QATab'
import { QuizTab }    from './tabs/QuizTab'
import { SummaryTab } from './tabs/SummaryTab'
import type { TabId } from '@/types'

interface AIPanelProps {
  extractedText: string
  pdfName:       string
  isLoaded:      boolean
  currentPage:   number
  totalPages:    number
  isMobile:      boolean
  mobileVisible: boolean
  getPageText:   (pageNum: number) => Promise<string>
}

const TABS: { id: TabId; icon: string; label: string }[] = [
  { id: 'qa',      icon: '💬', label: 'Q&A'     },
  { id: 'quiz',    icon: '🧠', label: 'Quiz'    },
  { id: 'summary', icon: '📝', label: 'Summary' },
]

// ── Mobile drag handle — drag up/down to resize the bottom sheet ──
function MobileDragHandle({ panelRef }: { panelRef: React.RefObject<HTMLDivElement> }) {
  const handleRef  = useRef<HTMLDivElement>(null)
  const startY     = useRef(0)
  const startH     = useRef(0)
  const isDragging = useRef(false)

  const onDragStart = useCallback((clientY: number) => {
    if (!panelRef.current) return
    isDragging.current = true
    startY.current = clientY
    startH.current = panelRef.current.offsetHeight
    handleRef.current?.classList.add('dragging')
    document.body.style.userSelect = 'none'
  }, [panelRef])

  const onDragMove = useCallback((clientY: number) => {
    if (!isDragging.current || !panelRef.current) return
    // Dragging UP increases height (delta is negative when moving up)
    const delta  = startY.current - clientY
    const newH   = Math.max(180, Math.min(window.innerHeight * 0.9, startH.current + delta))
    panelRef.current.style.height = `${newH}px`
    // Save preference
    localStorage.setItem('sl-mobile-panel-h', String(newH))
  }, [panelRef])

  const onDragEnd = useCallback(() => {
    if (!isDragging.current) return
    isDragging.current = false
    handleRef.current?.classList.remove('dragging')
    document.body.style.userSelect = ''
  }, [])

  // Restore saved height on mount
  const savedH = localStorage.getItem('sl-mobile-panel-h')
  if (savedH && panelRef.current && !panelRef.current.style.height) {
    panelRef.current.style.height = `${savedH}px`
  }

  return (
    <div
      ref={handleRef}
      className="drag-handle"
      onMouseDown={e => onDragStart(e.clientY)}
      onTouchStart={e => onDragStart(e.touches[0].clientY)}
      onMouseMove={e => onDragMove(e.clientY)}
      onTouchMove={e => { e.preventDefault(); onDragMove(e.touches[0].clientY) }}
      onMouseUp={onDragEnd}
      onTouchEnd={onDragEnd}
      onMouseLeave={onDragEnd}
      style={{ touchAction: 'none' }}
    >
      <div className="drag-handle-bar" />
      <span className="drag-handle-hint">drag to resize</span>
    </div>
  )
}

export const AIPanel = forwardRef<HTMLDivElement, AIPanelProps>(
  ({ extractedText, pdfName, isLoaded, currentPage, totalPages,
     isMobile, mobileVisible, getPageText }, ref) => {

    const [activeTab, setActiveTab] = useState<TabId>('qa')

    return (
      <div
        ref={ref}
        style={!isMobile ? { width: '420px', background: 'var(--surface)', borderLeft: '1px solid var(--border)' } : { background: 'var(--surface)', borderLeft: '1px solid var(--border)' }}
        className={`
          flex flex-col overflow-hidden
          ${isMobile
            ? `ai-panel-mobile ${mobileVisible ? '' : 'hidden'}`
            : 'shrink-0 min-w-[280px] max-w-[65vw]'}
        `}
      >
        {/* Mobile resizable drag handle */}
        {isMobile && (
          <MobileDragHandle panelRef={ref as React.RefObject<HTMLDivElement>} />
        )}

        {/* Tab bar */}
        <div
          className="flex px-1 gap-0.5 shrink-0"
          style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}
        >
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-1.5 px-3.5 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap"
              style={{
                color: activeTab === tab.id ? 'var(--accent)' : 'var(--muted)',
                borderBottomColor: activeTab === tab.id ? 'var(--accent)' : 'transparent',
                background: 'transparent',
              }}
            >
              <span>{tab.icon}</span>{tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {activeTab === 'qa' && (
            <QATab
              extractedText={extractedText}
              pdfName={pdfName}
              isLoaded={isLoaded}
              currentPage={currentPage}
            />
          )}
          {activeTab === 'quiz' && (
            <QuizTab
              extractedText={extractedText}
              pdfName={pdfName}
              isLoaded={isLoaded}
              currentPage={currentPage}
              totalPages={totalPages}
              getPageText={getPageText}
            />
          )}
          {activeTab === 'summary' && (
            <SummaryTab
              extractedText={extractedText}
              pdfName={pdfName}
              isLoaded={isLoaded}
              currentPage={currentPage}
              getPageText={getPageText}
            />
          )}
        </div>
      </div>
    )
  }
)

AIPanel.displayName = 'AIPanel'
