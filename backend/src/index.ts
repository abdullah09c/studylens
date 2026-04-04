import 'dotenv/config'
import express, { Request, Response, NextFunction } from 'express'
import cors from 'cors'
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold, SchemaType } from '@google/generative-ai'

const quizSchema = {
  type: SchemaType.ARRAY,
  description: "A list of multiple choice questions",
  items: {
    type: SchemaType.OBJECT,
    properties: {
      q: { type: SchemaType.STRING, description: "The question text" },
      opts: { 
        type: SchemaType.ARRAY,
        items: { type: SchemaType.STRING },
        description: "Exact array of 4 multiple choice options"
      },
      ans: { type: SchemaType.INTEGER, description: "0-based index of the correct option" },
      exp: { type: SchemaType.STRING, description: "Explanation of why the answer is correct" },
    },
    required: ["q", "opts", "ans", "exp"]
  }
}

// ── Env validation ────────────────────────────────────────────────
const GEMINI_API_KEY  = process.env.GEMINI_API_KEY
const PORT            = parseInt(process.env.PORT ?? '3001', 10)
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,https://studylens09c.vercel.app')
  .split(',').map(o => o.trim())
const BACKEND_ACCESS_KEY = process.env.BACKEND_ACCESS_KEY

// Which Gemini model to use — can override via .env
// gemini-2.0-flash  = fastest, free tier, great for study tasks
// gemini-1.5-pro    = smarter, larger context window
// Primary model from .env, then fallback chain on quota errors
// Order: fastest/cheapest first, most capable last
const PRIMARY_MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite-preview'
const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemma-3-27b-it',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
]

if (!GEMINI_API_KEY) {
  console.error('❌  GEMINI_API_KEY is not set in .env')
  console.error('    Get your free key at: https://aistudio.google.com/app/apikey')
  process.exit(1)
}

if (!BACKEND_ACCESS_KEY) {
  console.error('❌  BACKEND_ACCESS_KEY is not set in .env')
  console.error('    Set a long random secret for backend request authentication')
  process.exit(1)
}

// ── Gemini client ─────────────────────────────────────────────────
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY)

const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT,        threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,       threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
]

function getModel(name: string, format?: 'json' | 'text') {
  return genAI.getGenerativeModel({
    model: name,
    safetySettings: SAFETY_SETTINGS,
    generationConfig: { 
      maxOutputTokens: 8192, 
      temperature: 0.4,
      ...(format === 'json' ? { 
        responseMimeType: 'application/json',
        responseSchema: quizSchema
      } : {})
    },
  })
}

// ── Express app ───────────────────────────────────────────────────
const app = express()

app.use(express.json({ limit: '2mb' }))

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(new Error('Access denied: Origin header is missing from the request.'))
    if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true)
    cb(new Error(`CORS: origin "${origin}" is not allowed`))
  },
  methods: ['POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-backend-key'],
}))

app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'OPTIONS') return next()
  const clientKey = req.get('x-backend-key')
  if (!clientKey || clientKey !== BACKEND_ACCESS_KEY) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  next()
})

// ── Types ─────────────────────────────────────────────────────────
interface ChatRequestBody {
  prompt: string
  model?: string
  stream?: boolean
  format?: 'json' | 'text'
}

// ── POST /api/chat ────────────────────────────────────────────────
// Frontend sends a prompt → we call Gemini → return the text result.
// GEMINI_API_KEY never leaves this server.
app.post('/api/chat', async (req: Request, res: Response) => {
  const { prompt, model, stream, format } = req.body as ChatRequestBody

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({ error: 'prompt is required' })
  }

  if (prompt.length > 50_000) {
    return res.status(413).json({ error: 'prompt too long (max 50 000 chars)' })
  }

  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

  // Build model list. If specific model requested by frontend, prioritize it.
  const modelsToTry = model
    ? [model, ...FALLBACK_MODELS.filter(m => m !== model)]
    : [PRIMARY_MODEL, ...FALLBACK_MODELS.filter(m => m !== PRIMARY_MODEL)]

  let lastError: Error & { status?: number } = new Error('Unknown error')

  for (const modelName of modelsToTry) {
    try {
      console.log(`🤖 Trying model: ${modelName}`)
      
      if (stream) {
        const result = await getModel(modelName, format).generateContentStream(prompt)
        res.setHeader('Content-Type', 'text/event-stream')
        res.setHeader('Cache-Control', 'no-cache')
        res.setHeader('Connection', 'keep-alive')
        
        let started = false
        try {
          for await (const chunk of result.stream) {
            started = true
            const chunkText = chunk.text()
            res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`)
          }
          res.end()
          return
        } catch (streamErr) {
          if (!started) throw streamErr // Let the outer catch handle and fallback
          console.error('Stream failed mid-way', streamErr)
          res.end()
          return
        }
      } else {
        const result = await getModel(modelName, format).generateContent(prompt)
        const text   = result.response.text()

        if (!text) {
          const reason = result.response.candidates?.[0]?.finishReason ?? 'UNKNOWN'
          // Empty response — try next model
          console.warn(`⚠️  ${modelName} returned empty. Reason: ${reason}. Trying next…`)
          continue
        }

        if (modelName !== PRIMARY_MODEL) {
          console.log(`✅  Responded via fallback model: ${modelName}`)
        }
        return res.json({ result: text, model: modelName })
      }

    } catch (err) {
      lastError = err as Error & { status?: number }
      const status = lastError.status ?? 500

      if (status === 429 || status === 404) {
        // Quota hit or model not found — try next model immediately
        console.warn(`⚠️  ${modelName} failed with status ${status}. Trying next model…`)
        await sleep(500)  // tiny pause before switching
        continue
      }

      // Non-quota error — don't bother trying other models
      console.error(`Gemini error on ${modelName}:`, lastError.message)
      return res.status(status).json({ error: lastError.message })
    }
  }

  // All models exhausted
  console.error('❌ All models exhausted. Last error:', lastError.message)
  const finalStatus = lastError.status ?? 500
  return res.status(finalStatus).json({
    error: finalStatus === 429 
      ? 'All Gemini models are currently rate limited. Please wait a few minutes and try again.'
      : `Failed after trying all models. Last error: ${lastError.message}`
  })
})

// ── Health check ──────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status:    'ok',
    model:     PRIMARY_MODEL,
    timestamp: new Date().toISOString(),
  })
})

// ── 404 ───────────────────────────────────────────────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' })
})

// ── Error handler ─────────────────────────────────────────────────
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err.message)
  res.status(500).json({ error: err.message })
})

// ── Start ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  StudyLens backend running on http://localhost:${PORT}`)
  console.log(`🤖  Primary model: ${PRIMARY_MODEL}`)
  console.log(`🔄  Fallback chain: ${FALLBACK_MODELS.join(' → ')}`)
  console.log(`🔒  API key: ${GEMINI_API_KEY.slice(0, 8)}…`)
  console.log('🛡️  Backend access key: set')
  console.log(`🌐  Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`)
})
