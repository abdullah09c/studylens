import React from 'react'
import ReactDOM from 'react-dom/client'

// ── PDF.js worker setup ───────────────────────────────────────────
// Must run BEFORE any component that uses PDF.js renders.
// pdfjs-dist 3.11 ships as CommonJS — import from build/pdf.js directly.
// Worker is loaded from CDN at runtime (matches package version 3.11.174).
import * as pdfjs from 'pdfjs-dist/build/pdf'
pdfjs.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'

import App from './App'
import './styles/globals.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
