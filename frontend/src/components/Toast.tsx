interface ToastProps {
  message: string
  visible: boolean
}

export function Toast({ message, visible }: ToastProps) {
  return (
    <div
      className={`
        fixed bottom-[72px] left-1/2 -translate-x-1/2
        bg-surface2 border border-border2 rounded-xl
        px-5 py-2.5 text-sm text-ink z-[999]
        pointer-events-none whitespace-nowrap
        transition-all duration-300
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}
      `}
    >
      {message}
    </div>
  )
}
