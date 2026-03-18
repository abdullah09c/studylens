import { useRef, useState, useCallback, useEffect } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import * as pdfjsLib from 'pdfjs-dist/build/pdf'

export interface UsePDFReturn {
  pdfDoc:        PDFDocumentProxy | null
  currentPage:   number
  totalPages:    number
  zoomLevel:     number
  extractedText: string
  pdfName:       string
  isLoaded:      boolean
  renderedPages: React.MutableRefObject<Record<number, boolean>>
  innerRef:      React.RefObject<HTMLDivElement>
  viewportRef:   React.RefObject<HTMLDivElement>
  loadPDF:            (buffer: ArrayBuffer, name: string, cachedText?: string) => Promise<string>
  renderPage:         (n: number) => Promise<void>
  rerenderAll:        (restorePage?: number) => Promise<void>
  goToPage:           (page: number) => Promise<void>
  changePage:         (delta: number) => void
  setZoom:            (z: number) => void
  setCurrentPage:     (n: number) => void
  clearPDF:           () => void
  getPageText:        (pageNum: number) => Promise<string>
  getPageRangeText:   (from: number, to: number) => Promise<string>
  getCurrentPageText: () => string
}

export function usePDF(): UsePDFReturn {
  const [pdfDoc,        setPdfDoc]        = useState<PDFDocumentProxy | null>(null)
  const [currentPage,   setCurrentPage]   = useState(1)
  const [totalPages,    setTotalPages]    = useState(0)
  const [zoomLevel,     setZoomState]     = useState(1.2)
  const [extractedText, setExtractedText] = useState('')
  const [pdfName,       setPdfName]       = useState('')
  const [isLoaded,      setIsLoaded]      = useState(false)

  const renderedPages    = useRef<Record<number, boolean>>({})
  const placeholderSizes = useRef<Record<number, { w: number; h: number }>>({})
  const innerRef         = useRef<HTMLDivElement>(null)
  const viewportRef      = useRef<HTMLDivElement>(null)
  const pdfDocRef        = useRef<PDFDocumentProxy | null>(null)
  const zoomRef          = useRef(1.2)
  const currentPageRef   = useRef(1)
  const extractedTextRef = useRef('')
  const pendingRenderRef = useRef<number[]>([])
  const isRenderingRef   = useRef(false)
  const renderQueueRef   = useRef<number[]>([])

  // ── Create a placeholder div (correct size, no canvas yet) ────────
  // This lets ALL pages exist in the DOM immediately → scrollbar works for any size PDF
  const createPlaceholder = useCallback(async (n: number) => {
    if (!pdfDocRef.current || !innerRef.current) return
    if (document.getElementById(`page-${n}`)) return   // already exists

    let size = placeholderSizes.current[n]
    if (!size) {
      const page     = await pdfDocRef.current.getPage(n)
      const viewport = page.getViewport({ scale: zoomRef.current })
      size = { w: viewport.width, h: viewport.height }
      placeholderSizes.current[n] = size
    }

    const wrap = document.createElement('div')
    wrap.id    = `page-${n}`
    wrap.style.cssText = `
      width:${size.w}px; height:${size.h}px;
      background:white; border-radius:3px; overflow:hidden;
      flex-shrink:0; box-shadow:0 4px 24px rgba(0,0,0,0.4);
      position:relative;
    `
    // Loading shimmer inside placeholder
    const shimmer = document.createElement('div')
    shimmer.style.cssText = 'position:absolute;inset:0;background:linear-gradient(90deg,#f0ede6 25%,#e8e4dc 50%,#f0ede6 75%);background-size:200% 100%;animation:shimmer 1.5s infinite'
    wrap.appendChild(shimmer)
    innerRef.current.appendChild(wrap)
  }, [])

  // ── Render actual canvas + text layer onto a placeholder ─────────
  const renderPage = useCallback(async (n: number) => {
    if (renderedPages.current[n] || !pdfDocRef.current) return
    if (!innerRef.current) {
      if (!pendingRenderRef.current.includes(n)) pendingRenderRef.current.push(n)
      return
    }

    let wrap = document.getElementById(`page-${n}`)
    if (!wrap) {
      await createPlaceholder(n)
      wrap = document.getElementById(`page-${n}`)
    }
    if (!wrap) return

    const page     = await pdfDocRef.current.getPage(n)
    const viewport = page.getViewport({ scale: zoomRef.current })

    // ── Canvas layer ──────────────────────────────────────────
    const canvas    = document.createElement('canvas')
    canvas.width    = viewport.width
    canvas.height   = viewport.height
    canvas.style.cssText = 'display:block;position:absolute;inset:0;z-index:1'

    wrap.innerHTML = ''   // remove shimmer
    wrap.style.width    = `${viewport.width}px`
    wrap.style.height   = `${viewport.height}px`
    wrap.style.position = 'relative'
    wrap.appendChild(canvas)

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Render canvas
    await page.render({ canvasContext: ctx, viewport }).promise

    // ── Text layer (invisible, selectable) ────────────────────
    // Sits on top of canvas at z-index 2 — transparent text, same positions
    const textLayerDiv = document.createElement('div')
    textLayerDiv.className = 'textLayer'
    textLayerDiv.style.cssText = [
      `position:absolute`,
      `inset:0`,
      `z-index:2`,
      `overflow:hidden`,
      `width:${viewport.width}px`,
      `height:${viewport.height}px`,
      // Required by PDF.js renderTextLayer — must match viewport.scale
      `--scale-factor:${viewport.scale}`,
    ].join(';')
    wrap.appendChild(textLayerDiv)

    // Get text content and render it into the text layer div
    const textContent = await page.getTextContent()

    // Use PDF.js built-in renderTextLayer for accurate positioning
    const pdfjsLib = await import('pdfjs-dist/build/pdf')
    if ((pdfjsLib as unknown as Record<string,unknown>).renderTextLayer) {
      const renderTask = (pdfjsLib as unknown as {
        renderTextLayer: (params: {
          textContentSource: unknown;
          container: HTMLElement;
          viewport: unknown;
        }) => { promise: Promise<void> }
      }).renderTextLayer({
        textContentSource: textContent,
        container:         textLayerDiv,
        viewport:          viewport,
      })
      await renderTask.promise
    }

    renderedPages.current[n] = true
  }, [createPlaceholder])

  // ── Lazy render: render pages near the viewport ───────────────────
  const lazyRender = useCallback(() => {
    if (!viewportRef.current || !pdfDocRef.current || isRenderingRef.current) return
    const vp     = viewportRef.current
    const vpTop  = vp.scrollTop
    const vpBot  = vpTop + vp.clientHeight
    const pages  = innerRef.current?.querySelectorAll<HTMLElement>('[id^="page-"]')
    if (!pages) return

    const toRender: number[] = []
    pages.forEach(el => {
      const n = parseInt(el.id.replace('page-', ''), 10)
      if (renderedPages.current[n]) return
      // Render pages within 2 screens above/below viewport
      const buffer = vp.clientHeight * 2
      if (el.offsetTop + el.offsetHeight >= vpTop - buffer &&
          el.offsetTop <= vpBot + buffer) {
        toRender.push(n)
      }
    })

    if (toRender.length === 0) return
    isRenderingRef.current = true
    void (async () => {
      for (const n of toRender) await renderPage(n)
      isRenderingRef.current = false
      // Check again in case scroll changed while rendering
      lazyRender()
    })()
  }, [renderPage])

  // ── Flush pending renders once innerRef mounts ────────────────────
  useEffect(() => {
    if (!isLoaded || !innerRef.current || pendingRenderRef.current.length === 0) return
    const toRender = [...pendingRenderRef.current]
    pendingRenderRef.current = []
    void (async () => { for (const n of toRender) await renderPage(n) })()
  }, [isLoaded, renderPage])

  // ── Re-render all (zoom change) ───────────────────────────────────
  const rerenderAll = useCallback(async (restorePage?: number) => {
    if (!pdfDocRef.current || !innerRef.current) return
    const pageToRestore = restorePage ?? currentPageRef.current

    renderedPages.current    = {}
    placeholderSizes.current = {}
    pendingRenderRef.current = []
    innerRef.current.innerHTML = ''

    // Re-create ALL placeholders so scroll positions are correct
    const total = pdfDocRef.current.numPages
    for (let i = 1; i <= total; i++) await createPlaceholder(i)

    // Scroll to restored page first
    setTimeout(() => {
      const el = document.getElementById(`page-${pageToRestore}`)
      if (el) el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' })
      // Then lazy render visible pages
      setTimeout(() => lazyRender(), 50)
    }, 30)
  }, [createPlaceholder, lazyRender])

  // ── Go to specific page (works for any page number, any PDF size) ─
  const goToPage = useCallback(async (page: number) => {
    if (!pdfDocRef.current) return
    const target = Math.max(1, Math.min(pdfDocRef.current.numPages, page))
    currentPageRef.current = target
    setCurrentPage(target)

    // Ensure placeholder exists for target page
    if (!document.getElementById(`page-${target}`)) {
      await createPlaceholder(target)
    }

    // Scroll to it
    setTimeout(() => {
      const el = document.getElementById(`page-${target}`)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      // Render the page and nearby pages
      setTimeout(() => lazyRender(), 100)
    }, 30)
  }, [createPlaceholder, lazyRender])

  // ── Text helpers ──────────────────────────────────────────────────
  const getPageText = useCallback(async (pageNum: number): Promise<string> => {
    if (!pdfDocRef.current) return ''
    const page    = await pdfDocRef.current.getPage(pageNum)
    const content = await page.getTextContent()
    const items   = content.items as Array<{ str: string }>
    return `[Page ${pageNum}]\n${items.map(s => s.str).join(' ')}`
  }, [])

  const getPageRangeText = useCallback(async (from: number, to: number): Promise<string> => {
    if (!pdfDocRef.current) return ''
    const parts: string[] = []
    for (let i = Math.max(1, from); i <= Math.min(pdfDocRef.current.numPages, to); i++) {
      parts.push(await getPageText(i))
    }
    return parts.join('\n\n')
  }, [getPageText])

  const getCurrentPageText = useCallback((): string => {
    const text = extractedTextRef.current
    const page = currentPageRef.current
    if (!text) return ''
    const pattern = new RegExp(`\\[Page ${page}\\]([\\s\\S]*?)(?=\\[Page ${page + 1}\\]|$)`)
    const match = text.match(pattern)
    return match ? `[Page ${page}]\n${match[1].trim()}` : ''
  }, [])

  const extractAllText = async (doc: PDFDocumentProxy): Promise<string> => {
    let full = ''
    for (let i = 1; i <= Math.min(doc.numPages, 30); i++) {
      const page    = await doc.getPage(i)
      const content = await page.getTextContent()
      const items   = content.items as Array<{ str: string }>
      full += `\n[Page ${i}]\n${items.map(s => s.str).join(' ')}\n`
    }
    return full.trim()
  }

  // ── Load PDF ──────────────────────────────────────────────────────
  const loadPDF = useCallback(async (
    buffer: ArrayBuffer,
    name: string,
    cachedText?: string,
  ): Promise<string> => {
    const doc = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise

    pdfDocRef.current        = doc
    zoomRef.current          = 1.2
    renderedPages.current    = {}
    placeholderSizes.current = {}
    currentPageRef.current   = 1
    pendingRenderRef.current = []

    if (innerRef.current) innerRef.current.innerHTML = ''

    setPdfDoc(doc)
    setTotalPages(doc.numPages)
    setCurrentPage(1)
    setPdfName(name)
    setZoomState(1.2)
    setIsLoaded(true)

    // Queue placeholders for all pages — flushed by useEffect
    for (let i = 1; i <= doc.numPages; i++) pendingRenderRef.current.push(i)

    const text = cachedText ?? await extractAllText(doc)
    extractedTextRef.current = text
    setExtractedText(text)
    return text
  }, [])

  // ── Flush pending (create placeholders) ──────────────────────────
  useEffect(() => {
    if (!isLoaded || !innerRef.current || pendingRenderRef.current.length === 0) return
    const toCreate = [...pendingRenderRef.current]
    pendingRenderRef.current = []
    void (async () => {
      // Create all placeholders first
      for (const n of toCreate) await createPlaceholder(n)
      // Then lazy-render pages near the viewport
      lazyRender()
    })()
  }, [isLoaded, createPlaceholder, lazyRender])

  // ── Expose lazyRender so PDFViewer can call it on scroll ──────────
  const setZoom = useCallback((z: number) => {
    const clamped = Math.max(0.5, Math.min(2.5, z))
    zoomRef.current = clamped
    setZoomState(clamped)
  }, [])

  const changePage = useCallback((delta: number) => {
    setCurrentPage(prev => {
      const next = Math.max(1, Math.min(pdfDocRef.current?.numPages ?? 1, prev + delta))
      currentPageRef.current = next
      document.getElementById(`page-${next}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return next
    })
  }, [])

  const setCurrentPageWrapped = useCallback((n: number) => {
    currentPageRef.current = n
    setCurrentPage(n)
  }, [])

  const clearPDF = useCallback(() => {
    pdfDocRef.current        = null
    renderedPages.current    = {}
    placeholderSizes.current = {}
    extractedTextRef.current = ''
    currentPageRef.current   = 1
    pendingRenderRef.current = []
    if (innerRef.current) innerRef.current.innerHTML = ''
    setPdfDoc(null); setTotalPages(0); setCurrentPage(1)
    setPdfName(''); setExtractedText(''); setIsLoaded(false)
  }, [])

  // Expose lazyRender as part of hook so PDFViewer scroll can call it
  ;(usePDF as unknown as { _lazyRender?: () => void })._lazyRender = lazyRender

  return {
    pdfDoc, currentPage, totalPages, zoomLevel,
    extractedText, pdfName, isLoaded,
    renderedPages, innerRef, viewportRef,
    loadPDF, renderPage, rerenderAll, goToPage,
    changePage, setZoom,
    setCurrentPage: setCurrentPageWrapped,
    clearPDF,
    getPageText, getPageRangeText, getCurrentPageText,
    // @ts-expect-error expose for scroll callback
    lazyRender,
  }
}
