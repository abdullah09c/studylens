import { useRef, useCallback } from 'react'

interface UsePinchZoomOptions {
  onZoomChange: (newZoom: number) => void
  getZoom:      () => number
  onRerender:   () => Promise<void>
  minZoom?:     number
  maxZoom?:     number
}

export function usePinchZoom({
  onZoomChange,
  getZoom,
  onRerender,
  minZoom = 0.5,
  maxZoom = 2.5,
}: UsePinchZoomOptions) {
  const pinching     = useRef(false)
  const startDist    = useRef(0)
  const startZoom    = useRef(1.2)
  const liveScale    = useRef(1)
  const indicatorRef = useRef<HTMLDivElement | null>(null)
  const indicatorTimer = useRef<ReturnType<typeof setTimeout>>()

  function getTouchDist(touches: React.TouchList | TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX
    const dy = touches[0].clientY - touches[1].clientY
    return Math.sqrt(dx * dx + dy * dy)
  }

  function showIndicator(zoom: number) {
    if (!indicatorRef.current) return
    clearTimeout(indicatorTimer.current)
    indicatorRef.current.textContent = `🔍 ${Math.round(zoom * 100)}%`
    indicatorRef.current.classList.add('show')
    indicatorTimer.current = setTimeout(() => {
      indicatorRef.current?.classList.remove('show')
    }, 1200)
  }

  const onTouchStart = useCallback((
    e: React.TouchEvent<HTMLDivElement>,
    viewportEl: HTMLDivElement,
  ) => {
    if (e.touches.length !== 2) return
    pinching.current   = true
    startDist.current  = getTouchDist(e.touches)
    startZoom.current  = getZoom()
    liveScale.current  = 1
    viewportEl.style.touchAction = 'none'
    viewportEl.style.overflow    = 'hidden'
  }, [getZoom])

  const onTouchMove = useCallback((
    e: React.TouchEvent<HTMLDivElement>,
    innerEl: HTMLDivElement | null,
  ) => {
    if (!pinching.current || e.touches.length !== 2) return
    e.preventDefault()

    const newDist    = getTouchDist(e.touches)
    liveScale.current = newDist / startDist.current

    const previewZoom = Math.max(minZoom, Math.min(maxZoom, startZoom.current * liveScale.current))
    const cssScale    = previewZoom / startZoom.current

    if (innerEl) {
      innerEl.style.transformOrigin = 'top center'
      innerEl.style.transform       = `scale(${cssScale})`
      innerEl.style.transition      = 'none'
    }

    showIndicator(previewZoom)
  }, [minZoom, maxZoom])

  const onTouchEnd = useCallback(async (
    e: React.TouchEvent<HTMLDivElement>,
    viewportEl: HTMLDivElement,
    innerEl: HTMLDivElement | null,
  ) => {
    if (!pinching.current || e.touches.length >= 2) return
    pinching.current = false

    // Restore scroll
    viewportEl.style.touchAction = 'pan-x pan-y'
    viewportEl.style.overflow    = 'auto'

    // Remove live CSS transform
    if (innerEl) {
      innerEl.style.transform  = ''
      innerEl.style.transition = ''
    }

    const finalZoom = Math.max(minZoom, Math.min(maxZoom, startZoom.current * liveScale.current))

    // Only re-render if zoom changed meaningfully
    if (Math.abs(finalZoom - getZoom()) > 0.05) {
      onZoomChange(finalZoom)
      await onRerender()
    }

    showIndicator(finalZoom)
  }, [minZoom, maxZoom, getZoom, onZoomChange, onRerender])

  const onTouchCancel = useCallback((
    viewportEl: HTMLDivElement,
    innerEl: HTMLDivElement | null,
  ) => {
    if (!pinching.current) return
    pinching.current = false
    if (innerEl) { innerEl.style.transform = ''; innerEl.style.transition = '' }
    viewportEl.style.touchAction = 'pan-x pan-y'
    viewportEl.style.overflow    = 'auto'
  }, [])

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, indicatorRef }
}
