interface AboutModalProps {
  onClose: () => void
}

export function AboutModal({ onClose }: AboutModalProps) {
  // Close on backdrop click
  const handleBackdrop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-backdrop" onClick={handleBackdrop}>
      <div
        className="modal-card w-full max-w-md mx-4 rounded-2xl overflow-hidden"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          boxShadow: '0 24px 64px var(--shadow)',
        }}
      >
        {/* Header banner */}
        <div className="relative px-7 pt-8 pb-6"
          style={{ background: 'linear-gradient(135deg, var(--panel) 0%, var(--surface2) 100%)' }}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-ink transition-colors"
            style={{ background: 'var(--border)' }}
          >
            ✕
          </button>

          {/* App icon + name */}
          <div className="flex items-center gap-3.5 mb-5">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
              style={{ background: 'var(--accent)', boxShadow: '0 4px 16px var(--accent-glow)' }}
            >
              <img src="/favicon.svg" alt="StudyLens Icon" className="w-12 h-12" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink leading-tight">
                Study<span className="italic font-normal">Lens</span>
              </h2>
              <p className="text-xs text-muted mt-0.5">AI-Powered PDF Study Assistant</p>
            </div>
          </div>

          {/* Project description */}
          <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            StudyLens is an intelligent PDF reader that transforms static documents into
            interactive study sessions. Upload any PDF and get instant AI-powered Q&A,
            auto-generated quizzes, and smart summaries — all running privately in your browser
            with no data sent to any server except your own.
          </p>
        </div>

        {/* Divider */}
        <div style={{ height: '1px', background: 'var(--border)' }} />

        {/* Developer info */}
        <div className="px-7 py-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] mb-4" style={{ color: 'var(--muted)' }}>
            Developer
          </p>

          <div className="flex flex-col gap-3.5">

            {/* Name + University */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
                style={{ background: 'var(--surface2)', border: '1px solid var(--border)' }}
              >
                👨‍💻
              </div>
              <div>
                <p className="font-semibold text-sm text-ink">Abdullah Al Fuwad</p>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Noakhali Science and Technology University (NSTU)
                </p>
              </div>
            </div>

            {/* GitHub link */}
            <a
              href="https://github.com/abdullah09c"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all group"
              style={{ background: 'var(--surface2)', border: '1px solid var(--border)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"
                className="shrink-0 text-ink">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
              </svg>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-ink">github.com/abdullah09c</p>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>View source code</p>
              </div>
              <span className="text-muted group-hover:text-ink transition-colors text-sm">↗</span>
            </a>

          </div>
        </div>

        {/* Divider */}
        <div style={{ height: '1px', background: 'var(--border)' }} />

        {/* Tech stack footer */}
        {/* <div className="px-7 py-4 flex flex-wrap gap-1.5">
          {['React', 'TypeScript', 'Vite', 'Tailwind', 'PDF.js', 'Gemini AI'].map(tech => (
            <span
              key={tech}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium"
              style={{ background: 'var(--surface2)', color: 'var(--muted)', border: '1px solid var(--border)' }}
            >
              {tech}
            </span>
          ))}
        </div> */}

      </div>
    </div>
  )
}
