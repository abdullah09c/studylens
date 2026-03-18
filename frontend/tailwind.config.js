/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // All colors reference CSS variables so light/dark theme works automatically
      colors: {
        bg:       'var(--bg)',
        surface:  'var(--surface)',
        surface2: 'var(--surface2)',
        border:   'var(--border)',
        border2:  'var(--border2)',
        ink:      'var(--ink)',
        muted:    'var(--muted)',
        muted2:   'var(--muted2)',
        accent:   'var(--accent)',
        'accent-dim':  'var(--accent-dim)',
        'accent-glow': 'var(--accent-glow)',
        green:    'var(--green)',
        red:      'var(--red)',
        blue:     'var(--blue)',
        panel:    'var(--panel)',
      },
      fontFamily: {
        sans:  ['Outfit', 'sans-serif'],
        serif: ['Fraunces', 'serif'],
        mono:  ['JetBrains Mono', 'monospace'],
      },
      animation: {
        msgIn: 'msgIn 0.3s ease both',
        spin:  'spin 0.7s linear infinite',
      },
    },
  },
  plugins: [],
}
