import { useState, useRef, useCallback } from 'react'

export function useToast() {
  const [message, setMessage] = useState('')
  const [visible,  setVisible]  = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const showToast = useCallback((msg: string) => {
    setMessage(msg)
    setVisible(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setVisible(false), 3200)
  }, [])

  return { message, visible, showToast }
}
