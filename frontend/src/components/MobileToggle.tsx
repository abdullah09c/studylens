// MobileToggle is now rendered INSIDE the topbar on mobile,
// not floating over the chat input.
// This component is kept for the PDF viewer toolbar area.

interface MobileToggleProps {
  visible:  boolean
  onToggle: () => void
}

export function MobileToggle({ visible, onToggle }: MobileToggleProps) {
  return (
    <button
      onClick={onToggle}
      className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all active:scale-95 select-none"
      style={{
        background: visible ? 'var(--accent-glow)' : 'transparent',
        border:     `1px solid ${visible ? 'var(--accent-dim)' : 'var(--border2)'}`,
        color:      visible ? 'var(--accent)' : 'var(--muted)',
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--accent)' }} />
      {visible ? 'Hide AI' : 'AI Tools'}
    </button>
  )
}
