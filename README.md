# StudyLens — AI PDF Reader

An AI-powered PDF reader with Q&A chat, auto-generated quizzes, and smart summaries.
Built with React + TypeScript + Vite (frontend) and Express + TypeScript (backend).

---

## Features

- **PDF Viewer** — open files or paste a URL, pinch-to-zoom on mobile, resizable panel on desktop
- **Smart Storage** — File System Access API on Chrome/Edge desktop, IndexedDB on all other browsers
- **Q&A Chat** — ask anything about your PDF, AI answers from the document only
- **Quiz Generator** — auto-generates MCQs with scoring and explanations
- **AI Summary** — summarize any topic, chapter, or the whole PDF in 4 styles
- **Secure API** — Anthropic key lives only on the backend, never in the browser

---

## Project Structure

```
studylens/
├── frontend/          # React + Vite + TypeScript + Tailwind
│   ├── src/
│   │   ├── components/   # UI components
│   │   ├── hooks/        # usePDF, useStorage, usePinchZoom, useToast
│   │   ├── lib/          # api.ts (calls backend), storage.ts (IDB helpers)
│   │   └── types/        # Shared TypeScript types
│   └── vercel.json
│
└── backend/           # Express + TypeScript — API key proxy
    ├── src/index.ts   # POST /api/chat → calls Anthropic
    └── vercel.json
```

---

## Local Development

### 1. Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/studylens.git
cd studylens

# Install frontend deps
cd frontend && npm install

# Install backend deps
cd ../backend && npm install
```

### 2. Set up environment variables

```bash
# Backend
cd backend
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

```bash
# Frontend
cd frontend
cp .env.example .env
# Leave VITE_API_URL empty for local dev (Vite proxy handles it)
```

### 3. Run both servers

```bash
# Terminal 1 — backend (port 3001)
cd backend && npm run dev

# Terminal 2 — frontend (port 5173)
cd frontend && npm run dev
```

Open **http://localhost:5173**

---

## Deployment (Vercel)

### Deploy backend first

1. Push the `backend/` folder to a GitHub repo (or monorepo)
2. Go to [vercel.com](https://vercel.com) → New Project → import your repo
3. Set **Root Directory** to `backend`
4. Add environment variable:
   - `ANTHROPIC_API_KEY` = your key from [console.anthropic.com](https://console.anthropic.com)
   - `ALLOWED_ORIGINS` = `https://your-frontend.vercel.app` (set after frontend deploy)
5. Deploy → copy the backend URL (e.g. `https://studylens-api.vercel.app`)

### Deploy frontend

1. Go to Vercel → New Project → same repo
2. Set **Root Directory** to `frontend`
3. Add environment variable:
   - `VITE_API_URL` = your backend URL from above
4. Deploy → your app is live!

---

## Environment Variables

### Backend `.env`
| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic API key — **never share this** |
| `ALLOWED_ORIGINS` | Comma-separated allowed frontend URLs |
| `PORT` | Server port (Railway/Render set this automatically) |

### Frontend `.env`
| Variable | Description |
|---|---|
| `VITE_API_URL` | URL of deployed backend (empty = use Vite proxy in dev) |

---

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend framework | React 18 + TypeScript |
| Build tool | Vite 5 |
| Styling | Tailwind CSS v3 |
| PDF rendering | PDF.js 3.11 |
| Backend | Express + TypeScript |
| AI | Anthropic Claude (via official SDK) |
| Storage | File System Access API + IndexedDB |
| Deployment | Vercel (both frontend + backend) |

---

## Security

- The Anthropic API key **only exists on the backend server**
- Frontend calls `/api/chat` on your own backend — never Anthropic directly
- CORS is locked to your frontend origin only
- Prompts are capped at 50,000 chars to prevent abuse
- `.env` is in `.gitignore` — the key will never be committed

---

## License

MIT
