<div align="center">

# 🎓 EduGen

### AI-Powered Adaptive Educational Content Generator

**Завантажуй лекції → Отримуй конспекти, глосарії та інтерактивні тести — автоматично**

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![Django](https://img.shields.io/badge/Django-5.0-092E20?style=flat-square&logo=django&logoColor=white)](https://djangoproject.com)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docker.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

---

[✨ Особливості](#-особливості) · [🏗️ Архітектура](#️-архітектура) · [🚀 Швидкий старт](#-швидкий-старт) · [📡 API](#-api-reference) · [🛠️ Команди](#️-команди) · [📁 Структура](#-структура-проєкту)

</div>

---

## ✨ Особливості

| Функція | Опис |
|---------|------|
| 📄 **Мультиформатний парсинг** | PDF (PyMuPDF + pdfplumber fallback), DOCX, TXT, Web-сторінки |
| 🧠 **RAG Pipeline** | Семантична розбивка → векторизація → ChromaDB → розумний пошук |
| 🤖 **Dual LLM** | Google Gemini 1.5 Flash як основний, Groq Llama 3.1 як автоматичний fallback |
| 📚 **4 типи генерації** | Конспект, Глосарій, MCQ тест, Відкриті питання |
| 🎯 **Bloom's Taxonomy** | 6 рівнів когнітивної складності для тестів |
| 📥 **Мультиформатний експорт** | PDF (reportlab), Markdown, Anki CSV, Moodle GIFT |
| 🎮 **Інтерактивний Quiz** | MCQ плеєр з glassmorphism дизайном та score screen |
| 🔐 **JWT Автентифікація** | Access + Refresh tokens із автоматичним оновленням |
| 🐳 **Docker Only** | Весь стек запускається однією командою — нічого локально ставити не потрібно |

---

## 🏗️ Архітектура

```
┌─────────────────────────────────────────────────────────────┐
│                        EduGen Stack                          │
├──────────────┬──────────────────────────────────────────────┤
│   FRONTEND   │  React 19 + Vite 8 + TypeScript + Tailwind   │
│   Port 3000  │  shadcn/ui · Zustand · React Query · Axios   │
├──────────────┼──────────────────────────────────────────────┤
│   BACKEND    │  Django 5 + Django REST Framework             │
│   Port 8000  │  JWT Auth · Celery Workers · PostgreSQL       │
├──────────────┼──────────────────────────────────────────────┤
│   SERVICES   │  ChromaDB (Vector Store) · Redis (Broker)    │
│              │  sentence-transformers (Embeddings)           │
├──────────────┼──────────────────────────────────────────────┤
│  LLM APIs    │  Gemini 1.5 Flash (primary) → Groq Llama 3.1 │
└──────────────┴──────────────────────────────────────────────┘
```

### Повний Pipeline обробки документу

```
User Upload
    │
    ▼
┌─────────┐    ┌──────────────┐    ┌─────────────────┐
│  Parser │───▶│   Chunker    │───▶│    Embedder     │
│ PDF/DOCX│    │ SemanticSplit│    │sentence-transf. │
│  /Web   │    │ +Overlap+    │    │ multilingual    │
└─────────┘    │ HeadingDetect│    └────────┬────────┘
               └──────────────┘             │
                                            ▼
                                   ┌────────────────┐
                                   │   ChromaDB     │
                                   │  Vector Store  │
                                   └────────┬───────┘
                                            │
                              ┌─────────────▼──────────────┐
                              │       Smart Retriever       │
                              │  summary: all chunks sorted │
                              │  MCQ: diverse sampling      │
                              │  glossary: definition-first │
                              └─────────────┬──────────────┘
                                            │
                              ┌─────────────▼──────────────┐
                              │        LLM Service          │
                              │  Gemini 1.5 Flash (primary) │
                              │  → Groq Llama 3.1 (fallback)│
                              │  + Retry logic + JSON parse  │
                              └─────────────┬──────────────┘
                                            │
                              ┌─────────────▼──────────────┐
                              │     Generation Result       │
                              │  JSON → DB → API Response   │
                              └────────────────────────────┘
```

---

## 🚀 Швидкий старт

### Вимоги

- **Docker** та **Docker Compose** — єдина залежність, нічого іншого ставити не потрібно
- API ключі: [Gemini](https://aistudio.google.com/) (безкоштовно) · [Groq](https://console.groq.com/) (безкоштовно)

### 1. Клонуй та налаштуй

```bash
git clone <your-repo>
cp .env.example .env
```

Відкрий `.env` та заповни ключі:
```env
GEMINI_API_KEY=your_key_here   # aistudio.google.com
GROQ_API_KEY=your_key_here     # console.groq.com
```

### 2. Запуск (однією командою)

```bash
./dev.sh init
```

Ця команда:
1. Збирає всі Docker образи
2. Запускає весь стек (PostgreSQL, Redis, ChromaDB, Django, Celery, Frontend)
3. Виконує Django міграції

Готово! Відкрий у браузері:
- **Frontend:** http://localhost:3000
- **Django Admin:** http://localhost:8000/admin
- **API:** http://localhost:8000/api/

### 3. Повсякденне використання

```bash
./dev.sh start          # Запустити сервіси
./dev.sh stop           # Зупинити сервіси
./dev.sh status         # Перевірити статус
./dev.sh logs           # Переглянути логи
./dev.sh migrate        # Виконати міграції
./dev.sh superuser      # Створити адміна
./dev.sh down           # Зупинити та видалити контейнери
./dev.sh clean          # Повне очищення (контейнери + volumes + образи)
```

Або через Makefile:
```bash
make init
make start
make stop
make status
make logs
make migrate
make superuser
make down
make clean
```

---

## 🛠️ Команди

Всі команди доступні через `./dev.sh` або `make <command>`.

### 🐳 Lifecycle

| Команда | Що робить |
|---------|-----------|
| `./dev.sh init` | Build + start всіх сервісів + міграції |
| `./dev.sh start` | Запуск всіх сервісів (без rebuild) |
| `./dev.sh stop` | Зупинка всіх сервісів |
| `./dev.sh restart` | Перезапуск всіх сервісів |
| `./dev.sh down` | Зупинка + видалення контейнерів |
| `./dev.sh clean` | Повне очищення: контейнери + volumes + локальні образи |

### 📊 Status & Logs

| Команда | Що робить |
|---------|-----------|
| `./dev.sh status` | Показує статус всіх контейнерів |
| `./dev.sh logs` | Логи всіх сервісів у реальному часі |
| `./dev.sh logs <svc>` | Логи конкретного сервісу (`db`, `redis`, `backend`, `frontend`, `celery_worker`, `celery_beat`, `chromadb`) |

### 🔧 Django

| Команда | Що робить |
|---------|-----------|
| `./dev.sh migrate` | `makemigrations` + `migrate` всередині Docker |
| `./dev.sh superuser` | Створення Django superuser |
| `./dev.sh shell` | Django Python shell всередині Docker |

---

## 📁 Структура проєкту

```
olesia/
│
├── 🐳 docker-compose.yml        # Весь стек в одному файлі
├── 🔑 .env.example              # Шаблон змінних оточення
├── 🛠️  Makefile                  # Команди управління (обгортка над dev.sh)
├── 🔧 dev.sh                    # Єдиний скрипт управління Docker середовищем
├── 📖 README.md                 # Цей файл
├── 📋 PROGRESS.md               # Детальний трекер прогресу
│
├── backend/                     # Django 5 + DRF + Celery
│   ├── config/
│   │   ├── settings.py          # Всі налаштування (DB, Redis, JWT, CORS)
│   │   ├── urls.py              # Головний роутинг
│   │   ├── celery.py            # Celery конфігурація
│   │   └── wsgi.py
│   │
│   ├── apps/
│   │   ├── users/               # Автентифікація (JWT, кастомна User модель)
│   │   ├── documents/           # Документи (upload, parsing, status)
│   │   ├── generation/          # Генерація контенту (Celery tasks)
│   │   └── exports/             # Експорт (PDF, MD, Anki, Moodle)
│   │
│   ├── services/
│   │   ├── parsers/
│   │   │   ├── pdf_parser.py    # PyMuPDF + pdfplumber fallback
│   │   │   ├── docx_parser.py   # python-docx (headings збережені)
│   │   │   └── web_parser.py    # BeautifulSoup4 content extraction
│   │   ├── rag/
│   │   │   ├── chunker.py       # SemanticChunker (headings + sentences + overlap)
│   │   │   ├── embedder.py      # sentence-transformers (singleton, multilingual)
│   │   │   ├── vector_store.py  # ChromaDB (cosine similarity)
│   │   │   └── retriever.py     # SmartRetriever (3 стратегії)
│   │   └── llm/
│   │       ├── provider.py      # BaseLLMProvider + RetryableLLMProvider
│   │       ├── gemini.py        # Gemini 1.5 Flash (JSON mode)
│   │       └── groq_client.py   # Llama 3.1 (fallback) + factory
│   │
│   ├── requirements.txt
│   └── Dockerfile
│
└── frontend/                    # React 19 + Vite 8 + TypeScript
    ├── src/
    │   ├── api/
    │   │   └── client.ts        # Axios + JWT interceptors + auto-refresh
    │   ├── store/
    │   │   └── authStore.ts     # Zustand (persisted auth state)
    │   ├── hooks/
    │   │   └── usePolling.ts    # React Query polling hooks
    │   ├── components/ui/       # shadcn/ui компоненти
    │   │   ├── button.tsx
    │   │   ├── card.tsx
    │   │   ├── input.tsx
    │   │   ├── badge.tsx
    │   │   ├── progress.tsx
    │   │   └── tabs.tsx
    │   ├── pages/
    │   │   ├── AuthPage.tsx        # Login/Register (split layout)
    │   │   ├── DashboardPage.tsx   # Документи + drag-n-drop upload
    │   │   ├── DocumentDetailPage.tsx # Конфігуратор генерації
    │   │   ├── ResultsPage.tsx     # Summary/Glossary/MCQ/Questions tabs
    │   │   └── HistoryPage.tsx     # Список всіх генерацій
    └── App.tsx                 # React Router + QueryClient
```

---

## 📡 API Reference

> Base URL: `http://localhost:8000/api/`
> Автентифікація: `Authorization: Bearer <access_token>`

### 🔐 Auth

| Метод | Endpoint | Опис |
|-------|----------|------|
| `POST` | `/auth/register/` | Реєстрація (email, first/last name, password) |
| `POST` | `/auth/login/` | Вхід → `{access, refresh}` |
| `POST` | `/auth/logout/` | Інвалідація refresh token |
| `GET` | `/auth/profile/` | Профіль поточного користувача |
| `POST` | `/auth/token/refresh/` | Оновлення access token |

### 📄 Документи

| Метод | Endpoint | Опис |
|-------|----------|------|
| `GET` | `/documents/` | Список всіх документів |
| `POST` | `/documents/upload/` | Завантаження файлу (multipart) |
| `POST` | `/documents/from-url/` | Завантаження з URL |
| `GET` | `/documents/{id}/` | Деталі документа |
| `GET` | `/documents/{id}/status/` | Статус обробки + прогрес (для polling) |
| `GET` | `/documents/{id}/chunks/` | Список чанків документа |
| `DELETE` | `/documents/{id}/` | Видалення документа + ChromaDB vectors |

**Статуси документа:** `pending` → `processing` → `ready` / `error`

### ⚡ Генерація

| Метод | Endpoint | Опис |
|-------|----------|------|
| `POST` | `/generate/` | Почати генерацію |
| `GET` | `/generate/` | Список всіх сесій |
| `GET` | `/generate/{id}/status/` | Статус генерації (для polling) |
| `GET` | `/generate/{id}/result/` | Результат генерації (JSON) |

**Типи генерації:** `summary` · `glossary` · `mcq` · `open_questions`

**Приклад запиту:**
```json
POST /api/generate/
{
  "document_id": "uuid-here",
  "generation_type": "mcq",
  "config": {
    "bloom_level": 3,
    "question_count": 15,
    "section_filter": "Розділ 2"
  }
}
```

### 📥 Експорт

| Метод | Endpoint | Формат |
|-------|----------|--------|
| `GET` | `/export/{session_id}/pdf/` | `application/pdf` |
| `GET` | `/export/{session_id}/markdown/` | `text/markdown` |
| `GET` | `/export/{session_id}/anki/` | `text/csv` (Anki import) |
| `GET` | `/export/{session_id}/moodle/` | `text/plain` (GIFT format) |

---

## 🔧 Конфігурація (.env)

```env
# ============================================
# База даних
# ============================================
POSTGRES_DB=edugen
POSTGRES_USER=edugen
POSTGRES_PASSWORD=edugen_secret
POSTGRES_HOST=db
POSTGRES_PORT=5432

# ============================================
# Redis (Celery Broker)
# ============================================
REDIS_URL=redis://redis:6379/0

# ============================================
# ChromaDB (Vector Store)
# ============================================
CHROMA_HOST=chromadb
CHROMA_PORT=8000
CHROMA_TOKEN=edugen_chroma_token

# ============================================
# LLM API Keys (ОБОВ'ЯЗКОВО!)
# ============================================
GEMINI_API_KEY=           # https://aistudio.google.com/ (free)
GEMINI_MODEL=gemini-1.5-flash

GROQ_API_KEY=             # https://console.groq.com/ (free)
GROQ_MODEL=llama-3.1-8b-instant

# ============================================
# Django
# ============================================
SECRET_KEY=your-secret-key-here
DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

# ============================================
# CORS & JWT
# ============================================
CORS_ALLOWED_ORIGINS=http://localhost:3000
JWT_ACCESS_TOKEN_LIFETIME=60       # minutes
JWT_REFRESH_TOKEN_LIFETIME=1440    # minutes (1 day)

# ============================================
# File Uploads
# ============================================
MAX_UPLOAD_SIZE_MB=50
```

---

## 🧠 Технологічний стек

### Backend
| Технологія | Версія | Роль |
|-----------|--------|------|
| Django | 5.x | Web framework |
| Django REST Framework | 3.15 | API |
| SimpleJWT | latest | JWT Auth |
| Celery | 5.x | Async tasks |
| Redis | 7 | Task broker & cache |
| PostgreSQL | 16 | Main database |
| ChromaDB | latest | Vector store |
| sentence-transformers | latest | Text embeddings |
| PyMuPDF + pdfplumber | latest | PDF parsing |
| python-docx | latest | DOCX parsing |
| BeautifulSoup4 | latest | Web scraping |
| google-generativeai | latest | Gemini API |
| groq | latest | Groq/Llama API |
| reportlab | latest | PDF generation |
| langdetect | latest | Language detection |

### Frontend
| Технологія | Версія | Роль |
|-----------|--------|------|
| React | 19 | UI library |
| Vite | 8 | Build tool |
| TypeScript | 5.9 | Type safety |
| Tailwind CSS | 4 | Styling |
| shadcn/ui | — | Component library |
| Radix UI | latest | Accessible primitives |
| Zustand | 5 | State management |
| TanStack Query | 5 | Server state + polling |
| React Router | 7 | Client routing |
| Axios | 1.x | HTTP client |
| Lucide React | latest | Icons |

---

## 🗺️ Roadmap

- [x] Backend: Users, Documents, Generation, Exports
- [x] RAG Pipeline: Chunking, Embedding, Vector Store, Retrieval
- [x] LLM Integration: Gemini + Groq з fallback
- [x] Frontend: Auth, Dashboard, Results, Quiz, History
- [x] Docker Compose setup
- [x] Unified Docker management (dev.sh + Makefile)
- [ ] Rate limiting (django-ratelimit)
- [ ] File validation (magic bytes check)
- [ ] Nginx reverse proxy config
- [ ] Production Docker compose
- [ ] Unit & integration tests
- [ ] CI/CD pipeline
- [ ] User quota management

---
