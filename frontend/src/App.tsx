import { useState, useRef, useEffect, useCallback } from 'react'
import { TopBar }       from '@/components/TopBar'
import { PDFViewer }    from '@/components/PDFViewer'
import { AIPanel }      from '@/components/AIPanel'
import { ResizeHandle } from '@/components/ResizeHandle'
import { Toast }        from '@/components/Toast'
import { AboutModal }   from '@/components/AboutModal'
import { usePDF }       from '@/hooks/usePDF'
import { useStorage }   from '@/hooks/useStorage'
import { useToast }     from '@/hooks/useToast'
import { useTheme }     from '@/hooks/useTheme'
import { USE_FSA }      from '@/lib/storage'

export default function App() {
  const pdf     = usePDF()
  const storage = useStorage()
  const toast   = useToast()
  const { theme, toggle: toggleTheme } = useTheme()

  const aiPanelRef     = useRef<HTMLDivElement>(null)
  const [aiPanelW,     setAiPanelW]     = useState(420)
  const [isMobile,     setIsMobile]     = useState(window.innerWidth <= 768)
  const [aiVisible,    setAiVisible]    = useState(false)
  const [topbarHidden, setTopbarHidden] = useState(false)
  const [showAbout,    setShowAbout]    = useState(false)
  const lastScrollY = useRef(0)

  // ── Responsive detection ──────────────────────────────────
  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= 768
      setIsMobile(mobile)
      if (!mobile) setTopbarHidden(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // ── Restore cached PDF on mount ───────────────────────────
  useEffect(() => {
    void (async () => {
      const cached = await storage.restorePDF()
      if (!cached) return
      toast.showToast('⚡ Loading from cache…')
      await pdf.loadPDF(cached.buffer, cached.name, cached.text)
      toast.showToast(`⚡ Loaded — "${cached.name}"`)
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Mobile topbar auto-hide on PDF scroll ─────────────────
  const handlePDFScroll = useCallback((page: number) => {
    pdf.setCurrentPage(page)
    if (!isMobile) return
    const vp = document.getElementById('pdfViewport')
    if (!vp) return
    const y = vp.scrollTop
    if (y > lastScrollY.current + 8)      setTopbarHidden(true)
    else if (y < lastScrollY.current - 8) setTopbarHidden(false)
    lastScrollY.current = y
  }, [isMobile, pdf])

  // ── Open PDF file ─────────────────────────────────────────
  const handleOpenFile = useCallback(async () => {
    try {
      if (USE_FSA) {
        const res = await storage.openFileFSA()
        if (!res) return
        toast.showToast('⏳ Loading…')
        await storage.clearCache()
        const text = await pdf.loadPDF(res.buffer, res.name)
        await storage.persistPDF(res.buffer, res.name, text, res.handle)
      } else {
        const input = document.createElement('input')
        input.type   = 'file'
        input.accept = '.pdf'
        input.onchange = async () => {
          const file = input.files?.[0]
          if (!file) return
          toast.showToast('⏳ Reading…')
          await storage.clearCache()
          const { buffer, name } = await storage.openFileIDB(file)
          const text = await pdf.loadPDF(buffer, name)
          await storage.persistPDF(buffer, name, text)
          afterLoad()
        }
        input.click()
        return
      }
      afterLoad()
    } catch (e) {
      toast.showToast(`❌ ${(e as Error).message}`)
    }
  }, [pdf, storage, toast])

  // ── Open PDF from URL ─────────────────────────────────────
  const handleOpenURL = useCallback(async (url: string) => {
    toast.showToast('⏳ Fetching PDF…')
    try {
      const res  = await fetch(`https://corsproxy.io/?${encodeURIComponent(url)}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf  = await res.arrayBuffer()
      const name = decodeURIComponent(url.split('/').pop() ?? 'Document').replace(/\.pdf$/i, '')
      await storage.clearCache()
      const text = await pdf.loadPDF(buf, name)
      await storage.persistPDF(buf, name, text)
      afterLoad()
      toast.showToast(`✅ Loaded — "${name}"`)
    } catch {
      toast.showToast('❌ Could not fetch URL — try uploading the file')
    }
  }, [pdf, storage, toast])

  const afterLoad = () => {
    if (isMobile) setTimeout(() => setAiVisible(true), 800)
  }

  // ── Clear cache ───────────────────────────────────────────
  const handleClearCache = useCallback(async () => {
    await storage.clearCache()
    pdf.clearPDF()
    toast.showToast('🗑 Cache cleared')
  }, [storage, pdf, toast])

  return (
    <div className="h-full flex flex-col overflow-hidden">

      <TopBar
        onOpenFile={handleOpenFile}
        onOpenURL={handleOpenURL}
        hidden={isMobile && topbarHidden}
        theme={theme}
        onToggleTheme={toggleTheme}
        onAbout={() => setShowAbout(true)}
        aiVisible={aiVisible}
        onToggleAI={() => setAiVisible(v => !v)}
      />

      <div
        className="flex flex-1 overflow-hidden"
        style={
          isMobile && topbarHidden
            ? { marginTop: '-52px', transition: 'margin-top 0.35s ease' }
            : { transition: 'margin-top 0.35s ease' }
        }
      >
        <PDFViewer
          pdf={pdf}
          onOpenFile={handleOpenFile}
          onClearCache={handleClearCache}
          onPageScroll={handlePDFScroll}
        />

        {!isMobile && (
          <ResizeHandle panelRef={aiPanelRef} onResize={setAiPanelW} />
        )}

        <AIPanel
          ref={aiPanelRef}
          extractedText={pdf.extractedText}
          pdfName={pdf.pdfName}
          isLoaded={pdf.isLoaded}
          currentPage={pdf.currentPage}
          totalPages={pdf.totalPages}
          isMobile={isMobile}
          mobileVisible={aiVisible}
          getPageText={pdf.getPageText}
        />
      </div>

      <Toast message={toast.message} visible={toast.visible} />

      {/* About modal */}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}

      {/* Suppress unused warning */}
      <span className="hidden">{aiPanelW}</span>
    </div>
  )
}
