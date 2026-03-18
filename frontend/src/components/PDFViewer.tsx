import { useRef, useCallback, useEffect, useState } from 'react'
import type { UsePDFReturn } from '@/hooks/usePDF'
import { usePinchZoom } from '@/hooks/usePinchZoom'
import { STORAGE_ENGINE } from '@/lib/storage'

interface PDFViewerProps {
  pdf:          UsePDFReturn
  onOpenFile:   () => void
  onClearCache: () => void
  onPageScroll: (page: number) => void
}

function ToolBtn({ onClick, disabled, title, children }: {
  onClick?: () => void; disabled?: boolean; title?: string; children: React.ReactNode
}) {
  return (
    <button onClick={onClick} disabled={disabled} title={title}
      className="w-7 h-7 rounded-md flex items-center justify-center text-sm transition-all disabled:opacity-30 disabled:cursor-not-allowed"
      style={{ background: 'transparent', border: '1px solid var(--border2)', color: 'var(--muted)' }}
      onMouseEnter={e => { if (!disabled) { const b = e.currentTarget; b.style.background = 'var(--surface2)'; b.style.color = 'var(--ink)' }}}
      onMouseLeave={e => { const b = e.currentTarget; b.style.background = 'transparent'; b.style.color = 'var(--muted)' }}
    >{children}</button>
  )
}

export function PDFViewer({ pdf, onOpenFile, onClearCache, onPageScroll }: PDFViewerProps) {
  const scrollbarRef = useRef<HTMLDivElement>(null)
  const thumbRef     = useRef<HTMLDivElement>(null)
  const isDragging   = useRef(false)
  const zoomRef      = useRef(pdf.zoomLevel)
  zoomRef.current    = pdf.zoomLevel

  // ── Go to page input state ────────────────────────────────────────
  const [gotoValue,    setGotoValue]    = useState('')
  const [gotoFocused,  setGotoFocused]  = useState(false)
  const gotoInputRef = useRef<HTMLInputElement>(null)

  // ── Zoom buttons ──────────────────────────────────────────────────
  const handleZoomBtn = async (delta: number) => {
    const page = pdf.currentPage
    pdf.setZoom(pdf.zoomLevel + delta)
    await pdf.rerenderAll(page)
  }

  // ── Pinch zoom ────────────────────────────────────────────────────
  const { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, indicatorRef } =
    usePinchZoom({
      onZoomChange: pdf.setZoom,
      getZoom:      () => zoomRef.current,
      onRerender:   useCallback(async () => {
        await pdf.rerenderAll(pdf.currentPage)
      }, [pdf]),
    })

  // ── Update scrollbar thumb ────────────────────────────────────────
  const updateThumb = useCallback((page: number, total: number) => {
    const bar   = scrollbarRef.current
    const thumb = thumbRef.current
    if (!bar || !thumb || total <= 1) return
    const ratio  = (page - 1) / (total - 1)
    const barH   = bar.clientHeight
    const thumbH = thumb.offsetHeight
    thumb.style.top = `${Math.round(ratio * Math.max(0, barH - thumbH))}px`
  }, [])

  useEffect(() => {
    updateThumb(pdf.currentPage, pdf.totalPages)
  }, [pdf.currentPage, pdf.totalPages, updateThumb])

  // ── Scroll handler — updates page counter + triggers lazy render ──
  const handleScroll = useCallback(() => {
    if (!pdf.isLoaded || !pdf.innerRef.current || !pdf.viewportRef.current) return

    // Trigger lazy render for newly visible pages
    // @ts-expect-error lazyRender exposed from hook
    if (typeof pdf.lazyRender === 'function') pdf.lazyRender()

    const vp     = pdf.viewportRef.current
    const vpTop  = vp.getBoundingClientRect().top
    const vpBot  = vp.getBoundingClientRect().bottom
    const pages  = pdf.innerRef.current.querySelectorAll<HTMLElement>('[id^="page-"]')

    let bestPage = pdf.currentPage
    let bestVis  = -1

    pages.forEach(el => {
      const r    = el.getBoundingClientRect()
      const vis  = Math.max(0, Math.min(r.bottom, vpBot) - Math.max(r.top, vpTop))
      if (vis > bestVis) { bestVis = vis; bestPage = parseInt(el.id.replace('page-', ''), 10) }
    })

    if (bestPage !== pdf.currentPage) {
      onPageScroll(bestPage)
      updateThumb(bestPage, pdf.totalPages)
    }
  }, [pdf, onPageScroll, updateThumb])

  // ── Go to page submit ─────────────────────────────────────────────
  const handleGotoSubmit = useCallback(async () => {
    const n = parseInt(gotoValue, 10)
    if (!isNaN(n) && n >= 1 && n <= pdf.totalPages) {
      await pdf.goToPage(n)
      onPageScroll(n)
    }
    setGotoValue('')
    gotoInputRef.current?.blur()
  }, [gotoValue, pdf, onPageScroll])

  // ── Scrollbar interactions ────────────────────────────────────────
  const handleBarClick = useCallback(async (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging.current) return
    const bar = scrollbarRef.current
    if (!bar || pdf.totalPages <= 1) return
    const rect  = bar.getBoundingClientRect()
    const ratio = (e.clientY - rect.top) / rect.height
    const page  = Math.max(1, Math.min(pdf.totalPages, Math.round(ratio * (pdf.totalPages - 1)) + 1))
    await pdf.goToPage(page)
    onPageScroll(page)
  }, [pdf, onPageScroll])

  const handleThumbMouseDown = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    isDragging.current = true
    const bar = scrollbarRef.current
    if (!bar) return
    const onMove = async (ev: MouseEvent) => {
      const rect  = bar.getBoundingClientRect()
      const ratio = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height))
      const page  = Math.max(1, Math.min(pdf.totalPages, Math.round(ratio * (pdf.totalPages - 1)) + 1))
      await pdf.goToPage(page)
      updateThumb(page, pdf.totalPages)
    }
    const onUp = () => {
      isDragging.current = false
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup',   onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup',   onUp)
  }, [pdf, updateThumb])

  const thumbH = Math.max(20, Math.min(80, Math.round((1 / Math.max(pdf.totalPages, 1)) * 400)))

  return (
    <div className="flex flex-col overflow-hidden flex-1 min-w-0"
      style={{ background: 'var(--panel)', borderRight: '1px solid var(--border)' }}>

      {/* Toolbar */}
      <div className="h-[42px] flex items-center px-3 gap-1.5 shrink-0"
        style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>

        <ToolBtn onClick={() => pdf.changePage(-1)} disabled={!pdf.isLoaded || pdf.currentPage <= 1}>‹</ToolBtn>

        {/* Page counter / Go to page input */}
        <div className="flex items-center gap-1 font-mono text-[11px]" style={{ color: 'var(--muted)' }}>
          {pdf.isLoaded ? (
            <>
              {/* Clickable current page — becomes input on click */}
              {gotoFocused ? (
                <input
                  ref={gotoInputRef}
                  type="number"
                  min={1}
                  max={pdf.totalPages}
                  value={gotoValue}
                  onChange={e => setGotoValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') void handleGotoSubmit()
                    if (e.key === 'Escape') { setGotoValue(''); setGotoFocused(false) }
                  }}
                  onBlur={() => { setGotoFocused(false); setGotoValue('') }}
                  autoFocus
                  placeholder={String(pdf.currentPage)}
                  className="w-10 text-center rounded outline-none font-mono text-[11px]"
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--accent)',
                    color: 'var(--ink)',
                    padding: '1px 2px',
                    // hide number input arrows
                    MozAppearance: 'textfield',
                  }}
                />
              ) : (
                <button
                  onClick={() => { setGotoFocused(true); setGotoValue('') }}
                  title="Click to go to page"
                  className="hover:underline cursor-pointer font-mono text-[11px] rounded px-1"
                  style={{
                    color: 'var(--ink)',
                    background: 'transparent',
                    border: 'none',
                    minWidth: '22px',
                    textAlign: 'center',
                  }}
                >{pdf.currentPage}</button>
              )}
              <span style={{ color: 'var(--muted)' }}>/ {pdf.totalPages}</span>
            </>
          ) : (
            <span>— / —</span>
          )}
        </div>

        <ToolBtn onClick={() => pdf.changePage(1)} disabled={!pdf.isLoaded || pdf.currentPage >= pdf.totalPages}>›</ToolBtn>

        <div className="w-px h-5 mx-0.5" style={{ background: 'var(--border)' }} />

        <ToolBtn onClick={() => handleZoomBtn(-0.2)}>−</ToolBtn>
        <span className="font-mono text-[11px] min-w-[36px] text-center" style={{ color: 'var(--muted)' }}>
          {Math.round(pdf.zoomLevel * 100)}%
        </span>
        <ToolBtn onClick={() => handleZoomBtn(0.2)}>+</ToolBtn>

        <div className="flex-1" />

        {pdf.isLoaded && <ToolBtn onClick={onClearCache} title="Clear cache">🗑</ToolBtn>}

        <span className="font-mono text-[11px] px-2 py-0.5 rounded max-w-[150px] truncate"
          style={{ background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
          {pdf.pdfName || 'No PDF loaded'}
        </span>
      </div>

      {/* Landing */}
      {!pdf.isLoaded && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8">
          <div className="w-16 h-16 border-2 border-dashed rounded-[18px] flex items-center justify-center text-3xl"
            style={{ borderColor: 'var(--border2)', color: 'var(--muted2)' }}>📄</div>
          <p className="font-serif text-xl text-center" style={{ color: 'var(--muted)' }}>
            Open a PDF to get started
          </p>
          <p className="text-sm text-center leading-relaxed max-w-[280px]" style={{ color: 'var(--muted2)' }}>
            Open a file or paste a URL above. Cached in your browser — no server needed.
          </p>
          <div className="rounded-xl p-4 text-xs leading-relaxed max-w-[300px] w-full"
            style={{
              background: STORAGE_ENGINE === 'fsa' ? 'rgba(76,175,130,0.06)' : 'rgba(80,144,224,0.06)',
              border: `1px solid ${STORAGE_ENGINE === 'fsa' ? 'rgba(76,175,130,0.25)' : 'rgba(80,144,224,0.25)'}`,
            }}>
            <p className="font-bold text-sm mb-2"
              style={{ color: STORAGE_ENGINE === 'fsa' ? 'var(--green)' : 'var(--blue)' }}>
              {STORAGE_ENGINE === 'fsa' ? '⚡ File System Access API' : '💾 IndexedDB Cache'}
            </p>
            <div className="flex flex-col gap-1" style={{ color: 'var(--muted)' }}>
              {STORAGE_ENGINE === 'fsa' ? (
                <><p>✅ Chrome/Edge desktop detected.</p><p>📁 PDF stays on disk.</p><p>🔁 One click re-opens next visit.</p></>
              ) : (
                <><p>✅ Firefox/Safari/Mobile detected.</p><p>📦 PDF cached in browser.</p><p>🔁 Loads instantly next visit.</p></>
              )}
            </div>
          </div>
          <button onClick={onOpenFile}
            className="px-4 py-2 rounded-lg text-sm font-bold transition-all hover:-translate-y-px"
            style={{ background: 'var(--accent)', color: '#0f0e0c' }}>
            📂 Open PDF File
          </button>
        </div>
      )}

      {/* PDF area — always mounted */}
      <div className="flex-1 flex overflow-hidden"
        style={{ display: pdf.isLoaded ? 'flex' : 'none' }}>

        {/* Viewport — no native scrollbar */}
        <div
          id="pdfViewport"
          ref={pdf.viewportRef}
          onScroll={handleScroll}
          onTouchStart={e => pdf.viewportRef.current && onTouchStart(e, pdf.viewportRef.current)}
          onTouchMove={e => onTouchMove(e, pdf.innerRef.current)}
          onTouchEnd={e => pdf.viewportRef.current && onTouchEnd(e, pdf.viewportRef.current, pdf.innerRef.current)}
          onTouchCancel={() => pdf.viewportRef.current && onTouchCancel(pdf.viewportRef.current, pdf.innerRef.current)}
          className="flex-1 overflow-auto"
          style={{ touchAction: 'pan-x pan-y', scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
        >
          <div ref={pdf.innerRef} className="pdf-viewport-inner" />
        </div>

        {/* Custom scrollbar — desktop only, works for ALL page counts */}
        <div
          ref={scrollbarRef}
          onClick={handleBarClick}
          className="relative shrink-0 cursor-pointer select-none max-md:hidden"
          style={{ width: '14px', background: 'var(--surface)', borderLeft: '1px solid var(--border)' }}
        >
          {/* Track */}
          <div className="absolute inset-1 rounded-full" style={{ background: 'var(--border)' }} />

          {/* Thumb */}
          <div
            ref={thumbRef}
            onMouseDown={handleThumbMouseDown}
            className="absolute left-1 right-1 rounded-full cursor-grab active:cursor-grabbing transition-opacity"
            style={{
              top:       '0px',
              height:    `${thumbH}px`,
              minHeight: '20px',
              background: 'var(--accent)',
              opacity:    0.8,
              zIndex:     1,
            }}
            onMouseEnter={e => { e.currentTarget.style.opacity = '1' }}
            onMouseLeave={e => { e.currentTarget.style.opacity = '0.8' }}
          />

          {/* Page number tooltip on hover */}
          <div className="absolute right-4 text-[9px] font-mono font-bold pointer-events-none"
            style={{
              top: thumbRef.current ? thumbRef.current.style.top : '0',
              color: 'var(--muted)',
              whiteSpace: 'nowrap',
            }}>
          </div>
        </div>
      </div>

      {/* Pinch zoom indicator */}
      <div ref={indicatorRef}
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl px-5 py-2.5 font-bold text-base z-[500] pointer-events-none whitespace-nowrap opacity-0 scale-90 transition-all duration-150 [&.show]:opacity-100 [&.show]:scale-100"
        style={{ background: 'var(--surface2)', border: '1px solid var(--accent-dim)', color: 'var(--accent)', backdropFilter: 'blur(8px)' }}
      />
    </div>
  )
}
