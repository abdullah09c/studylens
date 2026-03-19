import { useState, useRef, useEffect } from 'react'
import type { Theme } from '@/hooks/useTheme'

interface TopBarProps {
  onOpenFile:    () => void
  onOpenURL:     (url: string) => void
  hidden:        boolean
  theme:         Theme
  onToggleTheme: () => void
  onAbout:       () => void
  aiVisible:     boolean
  onToggleAI:    () => void
}

// ── Icon helpers ──────────────────────────────────────────────────
function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  )
}
function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  )
}
function LinkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
  )
}
function HamburgerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="3" y1="6"  x2="21" y2="6"/>
      <line x1="3" y1="12" x2="21" y2="12"/>
      <line x1="3" y1="18" x2="21" y2="18"/>
    </svg>
  )
}
function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6"  x2="6"  y2="18"/>
      <line x1="6"  y1="6"  x2="18" y2="18"/>
    </svg>
  )
}

// ── Small icon button ─────────────────────────────────────────────
function IconBtn({ onClick, title, children, active }: {
  onClick: () => void; title?: string; children: React.ReactNode; active?: boolean
}) {
  return (
    <button onClick={onClick} title={title}
      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all hover:scale-105 active:scale-95"
      style={{
        background: active ? 'var(--accent-glow)' : 'var(--surface2)',
        border: `1px solid ${active ? 'var(--accent-dim)' : 'var(--border2)'}`,
        color: active ? 'var(--accent)' : 'var(--muted)',
      }}>
      {children}
    </button>
  )
}

export function TopBar({
  onOpenFile, onOpenURL, hidden,
  theme, onToggleTheme, onAbout,
  aiVisible, onToggleAI,
}: TopBarProps) {
  const [urlOpen,    setUrlOpen]    = useState(false)
  const [url,        setUrl]        = useState('')
  const [menuOpen,   setMenuOpen]   = useState(false)
  const [model,      setModel]      = useState(() => localStorage.getItem('studylens_model') || 'gemini-3.1-flash-lite-preview')
  const urlInputRef  = useRef<HTMLInputElement>(null)
  const menuRef      = useRef<HTMLDivElement>(null)
  const isDark = theme === 'dark'

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    setModel(val)
    localStorage.setItem('studylens_model', val)
  }

  // Focus input when URL bar opens
  useEffect(() => {
    if (urlOpen) setTimeout(() => urlInputRef.current?.focus(), 50)
  }, [urlOpen])

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  const handleOpenURL = () => {
    if (url.trim()) { onOpenURL(url.trim()); setUrl(''); setUrlOpen(false) }
  }

  return (
    <>
      {/* ── Main topbar ── */}
      <header
        className={`
          h-[52px] flex items-center px-3 gap-2 shrink-0 z-50
          transition-all duration-300 ease-in-out
          ${hidden ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}
        `}
        style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <img src="/favicon.svg" alt="StudyLens Icon" className="w-10 h-10" />
          <div className="font-serif text-xl font-semibold tracking-tight" style={{ color: 'var(--accent)' }}>
            Study<span className="font-normal italic" style={{ color: 'var(--ink)' }}>Lens</span>
          </div>
        </div>

        <div className="w-px h-5 shrink-0" style={{ background: 'var(--border)' }} />

        {/* ── DESKTOP: inline URL bar ── */}
        <div className="hidden md:flex flex-1 items-center rounded-lg px-3 gap-2 h-[34px] min-w-0 transition-colors"
          style={{ background: 'var(--bg)', border: '1px solid var(--border2)' }}>
          <span className="text-sm shrink-0" style={{ color: 'var(--muted)' }}>🔗</span>
          <input type="text" value={url} onChange={e => setUrl(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleOpenURL()}
            placeholder="Paste a PDF URL…"
            className="flex-1 min-w-0 bg-transparent border-none outline-none font-mono text-[11px] placeholder:opacity-50"
            style={{ color: 'var(--ink)' }}
          />
        </div>
        <button onClick={handleOpenURL}
          className="hidden md:flex px-3.5 py-1.5 rounded-lg text-sm font-bold shrink-0 transition-all hover:-translate-y-px"
          style={{ background: 'var(--accent)', color: '#0f0e0c' }}>
          Open
        </button>

        {/* ── MOBILE: URL icon button ── */}
        <IconBtn onClick={() => { setUrlOpen(v => !v); setMenuOpen(false) }}
          title="Open PDF from URL" active={urlOpen}>
          <LinkIcon />
        </IconBtn>

        <div className="w-px h-5 shrink-0" style={{ background: 'var(--border)' }} />

        {/* PDF file button — both desktop + mobile */}
        <button onClick={onOpenFile}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold shrink-0 transition-all hover:opacity-80"
          style={{ background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border2)' }}>
          📂 <span className="hidden sm:inline">PDF</span>
        </button>

        {/* Spacer */}
        <div className="flex-1 md:hidden" />

        {/* ── MOBILE: AI Tools toggle ── */}
        <button onClick={onToggleAI}
          className="md:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all"
          style={{
            background: aiVisible ? 'var(--accent-glow)' : 'transparent',
            border: `1px solid ${aiVisible ? 'var(--accent-dim)' : 'var(--border2)'}`,
            color: aiVisible ? 'var(--accent)' : 'var(--muted)',
          }}>
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'var(--accent)' }} />
          {aiVisible ? 'Hide AI' : 'AI Tools'}
        </button>

        {/* ── DESKTOP: theme + about ── */}
        <div className="hidden md:flex items-center gap-1.5">
          <div className="w-px h-5" style={{ background: 'var(--border)' }} />
          <select 
            value={model} 
            onChange={handleModelChange}
            className="hidden lg:block text-xs font-semibold px-2 py-1.5 mx-1 rounded-lg outline-none cursor-pointer transition-colors"
            style={{ background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--ink)' }}
            title="AI Model"
          >
            <option value="gemini-3-flash-preview">Gemini 3 Flash</option>
            <option value="gemini-3.1-flash-lite-preview">Gemini 3.1 Flash Lite</option>
            <option value="gemma-3-27b-it">Gemma 3 27B (Thinking)</option>
            <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash Lite</option>
            <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
            <option value="gemini-2.0-flash-lite">Gemini 2.0 Flash Lite</option>
          </select>
          <IconBtn onClick={onToggleTheme} title={isDark ? 'Light mode' : 'Dark mode'}>
            {isDark ? <SunIcon /> : <MoonIcon />}
          </IconBtn>
          <IconBtn onClick={onAbout} title="About StudyLens">
            <span style={{ fontSize: '15px' }}>ℹ️</span>
          </IconBtn>
        </div>

        {/* ── MOBILE: hamburger menu ── */}
        <div className="md:hidden relative" ref={menuRef}>
          <IconBtn onClick={() => { setMenuOpen(v => !v); setUrlOpen(false) }}
            title="Menu" active={menuOpen}>
            {menuOpen ? <CloseIcon /> : <HamburgerIcon />}
          </IconBtn>

          {/* Dropdown */}
          {menuOpen && (
            <div
              className="absolute right-0 top-10 rounded-xl overflow-hidden shadow-xl z-[300] min-w-[180px]"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                boxShadow: '0 8px 32px var(--shadow)',
              }}
            >
              {/* Model Selector for mobile/tablet */}
              <div className="px-4 py-3 lg:hidden" style={{ borderBottom: '1px solid var(--border)' }}>
                <label className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted mb-1.5 block">
                  AI Model
                </label>
                <select 
                  value={model} 
                  onChange={handleModelChange}
                  className="w-full text-sm font-medium bg-transparent outline-none cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                >
                  <option value="gemini-3-flash-preview">Gemini 3 Flash</option>
                  <option value="gemini-3.1-flash-lite-preview">Gemini 3.1 Flash Lite</option>
                  <option value="gemma-3-27b-it">Gemma 3 27B</option>
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                  <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash Lite</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                  <option value="gemini-2.0-flash-lite">Gemini 2.0 Flash Lite</option>
                </select>
              </div>

              {/* Theme toggle */}
              <button onClick={() => { onToggleTheme(); setMenuOpen(false) }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all text-left"
                style={{ color: 'var(--ink)', borderBottom: '1px solid var(--border)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface2)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--surface2)', color: 'var(--muted)' }}>
                  {isDark ? <SunIcon /> : <MoonIcon />}
                </span>
                {isDark ? 'Light Mode' : 'Dark Mode'}
              </button>

              {/* About */}
              <button onClick={() => { onAbout(); setMenuOpen(false) }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all text-left"
                style={{ color: 'var(--ink)' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface2)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--surface2)', color: 'var(--muted)', fontSize: '15px' }}>
                  ℹ
                </span>
                About StudyLens
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ── URL input drawer — slides down below topbar on mobile ── */}
      {urlOpen && (
        <div
          className="flex items-center gap-2 px-3 py-2.5 shrink-0 md:hidden z-40"
          style={{
            background: 'var(--surface)',
            borderBottom: '1px solid var(--border)',
            animation: 'slideDown 0.2s ease',
          }}
        >
          <div className="flex-1 flex items-center rounded-lg px-3 gap-2 h-9 min-w-0"
            style={{ background: 'var(--bg)', border: '1px solid var(--accent)' }}>
            <span style={{ color: 'var(--muted)', fontSize: '13px' }}>🔗</span>
            <input
              ref={urlInputRef}
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleOpenURL() }}
              placeholder="Paste a PDF URL here…"
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-xs"
              style={{ color: 'var(--ink)', fontFamily: 'inherit' }}
            />
          </div>
          <button onClick={handleOpenURL}
            className="px-3.5 py-1.5 rounded-lg text-sm font-bold shrink-0"
            style={{ background: 'var(--accent)', color: '#0f0e0c' }}>
            Open
          </button>
          <button onClick={() => { setUrlOpen(false); setUrl('') }}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--muted)' }}>
            <CloseIcon />
          </button>
        </div>
      )}
    </>
  )
}
