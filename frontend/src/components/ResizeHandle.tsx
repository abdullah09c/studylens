import { useRef, useCallback, useEffect } from 'react'

interface ResizeHandleProps {
  onResize: (newWidth: number) => void
  panelRef: React.RefObject<HTMLDivElement>
}

const STORAGE_KEY = 'sl-panel-w'
const MIN_W = 280
const MAX_W_RATIO = 0.65

export function ResizeHandle({ onResize, panelRef }: ResizeHandleProps) {
  const dragging  = useRef(false)
  const startX    = useRef(0)
  const startW    = useRef(0)
  const handleRef = useRef<HTMLDivElement>(null)

  // Restore saved width on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && panelRef.current) {
      const w = parseInt(saved, 10)
      if (!isNaN(w)) {
        panelRef.current.style.width = `${w}px`
        onResize(w)
      }
    }
  }, [panelRef, onResize])

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    dragging.current = true
    startX.current   = e.clientX
    startW.current   = panelRef.current?.offsetWidth ?? 420
    handleRef.current?.classList.add('dragging')
    document.body.style.cursor     = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [panelRef])

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    dragging.current = true
    startX.current   = e.touches[0].clientX
    startW.current   = panelRef.current?.offsetWidth ?? 420
    handleRef.current?.classList.add('dragging')
  }, [panelRef])

  useEffect(() => {
    const maxW = () => window.innerWidth * MAX_W_RATIO

    const onMove = (clientX: number) => {
      if (!dragging.current || !panelRef.current) return
      const delta = startX.current - clientX   // dragging left = wider panel
      const newW  = Math.max(MIN_W, Math.min(maxW(), startW.current + delta))
      panelRef.current.style.width = `${newW}px`
      onResize(newW)
    }

    const onUp = () => {
      if (!dragging.current) return
      dragging.current = false
      handleRef.current?.classList.remove('dragging')
      document.body.style.cursor     = ''
      document.body.style.userSelect = ''
      if (panelRef.current) {
        localStorage.setItem(STORAGE_KEY, String(panelRef.current.offsetWidth))
      }
    }

    const mouseMoveHandler = (e: MouseEvent)  => onMove(e.clientX)
    const touchMoveHandler = (e: TouchEvent)  => onMove(e.touches[0].clientX)
    const mouseUpHandler   = ()               => onUp()
    const touchEndHandler  = ()               => onUp()

    document.addEventListener('mousemove',  mouseMoveHandler)
    document.addEventListener('touchmove',  touchMoveHandler, { passive: true })
    document.addEventListener('mouseup',    mouseUpHandler)
    document.addEventListener('touchend',   touchEndHandler)

    return () => {
      document.removeEventListener('mousemove',  mouseMoveHandler)
      document.removeEventListener('touchmove',  touchMoveHandler)
      document.removeEventListener('mouseup',    mouseUpHandler)
      document.removeEventListener('touchend',   touchEndHandler)
    }
  }, [panelRef, onResize])

  return (
    <div
      ref={handleRef}
      onMouseDown={onMouseDown}
      onTouchStart={onTouchStart}
      className="
        resize-handle
        w-1.5 bg-border hover:bg-accent-dim
        cursor-col-resize shrink-0 relative
        flex items-center justify-center
        transition-colors duration-200
        max-md:hidden
        after:content-[''] after:absolute after:inset-y-0 after:-inset-x-1.5 after:cursor-col-resize
      "
    >
      <div className="resize-grip" />
    </div>
  )
}
