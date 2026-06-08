# EduGen — Progress Tracker
_Last updated: 2026-02-25_

## ✅ Backend — Повністю готово

### Phase 0 — Bootstrap
- `docker-compose.yml` — PostgreSQL, Redis, ChromaDB, Django, Celery, Frontend
- `.env.example` — всі змінні оточення
- `backend/config/` — settings, urls, celery, wsgi

### Phase 1 — Автентифікація (Users app)
- `apps/users/models.py` — кастомна User модель (UUID, email-based)
- `apps/users/views.py` — RegisterView, ProfileView, LogoutView (JWT)
- `apps/users/urls.py` — auth endpoints

### Phase 2 — Документи та Парсинг
- `apps/documents/models.py` — Document + DocumentChunk
- `services/parsers/pdf_parser.py` — PyMuPDF + pdfplumber fallback
- `services/parsers/docx_parser.py` — python-docx (headings preserved)
- `services/parsers/web_parser.py` — BeautifulSoup4 content extraction
- `apps/documents/tasks.py` — повний pipeline Celery task з progress tracking

### Phase 3 — RAG Pipeline
- `services/rag/chunker.py` — SemanticChunker (headings → sentences + overlap)
- `services/rag/embedder.py` — sentence-transformers (paraphrase-multilingual-mpnet)
- `services/rag/vector_store.py` — ChromaDB (cosine similarity)
- `services/rag/retriever.py` — SmartRetriever (3 стратегії: summary/questions/glossary)

### Phase 4 — LLM Integration
- `services/llm/provider.py` — BaseLLMProvider + RetryableLLMProvider (retry + fallback)
- `services/llm/gemini.py` — GeminiProvider (Flash 1.5, JSON mode)
- `services/llm/groq_client.py` — GroqProvider (Llama 3.1) + factory `get_llm_provider()`
- `apps/generation/prompts.py` — всі промпти (Summary, Glossary, MCQ, Open Qs, Bloom)
- `apps/generation/services.py` — GenerationService

### Phase 5 — API Generation
- `apps/generation/models.py` — GenerationSession + GenerationResult
- `apps/generation/tasks.py` + `views.py` + `urls.py` — повний CRUD

### Phase 6 — Exports
- `apps/exports/services.py` — PDF (reportlab), Markdown, Anki CSV, Moodle GIFT
- `apps/exports/views.py` + `urls.py` — download endpoints

---

## ✅ Frontend — Повністю готово

**Stack:** React 19 + Vite + TypeScript + Tailwind CSS v4 + shadcn/ui components

### Components (shadcn/ui)
- `Button` — gradient/outline/ghost/destructive
- `Card` + sub-components — glassmorphism dark
- `Input` — dark field with focus ring
- `Badge` — status variants (ready/processing/error/pending)
- `Progress` — gradient fill
- `Tabs` — dark pill style

### Pages
| Page | Route | Status |
|------|-------|--------|
| AuthPage | `/login` | ✅ Split layout, gradient branding, login/register toggle |
| DashboardPage | `/dashboard` | ✅ Sidebar, drag-n-drop upload, URL mode, document cards + live progress |
| DocumentDetailPage | `/documents/:id` | ✅ Generation type selector, Bloom configurator, question slider |
| ResultsPage | `/results/:id` | ✅ Summary / Glossary / MCQ Player / Open Questions tabs |
| HistoryPage | `/history` | ✅ All sessions list with status and navigation |

### Features
- 🔐 JWT auth (Zustand store + axios interceptors + auto-refresh)
- 🔄 Live polling (document status, generation status via React Query)
- 🎮 Interactive MCQ Quiz player with score screen
- 📥 Export buttons (PDF, Markdown, Anki, Moodle GIFT)
- 📱 Fully responsive (mobile sidebar toggling)
- ✨ Apple-inspired aesthetics, glassmorphism, gradient orbs

---


### Ручний запуск (Backend)

### Frontend
```bash
cd frontend
npm install
npm run dev  # Runs on http://localhost:3000
```

### Docker (повний стек)
```bash
cp .env.example .env  # Fill in API keys
docker-compose up --build
```

---

## 🔑 Потрібні API ключі
- `GEMINI_API_KEY` — безкоштовно: https://aistudio.google.com/
- `GROQ_API_KEY` — безкоштовно: https://console.groq.com/
