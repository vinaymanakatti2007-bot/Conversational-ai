# ✦ ConversaAI — Intelligent Conversational AI Assistant

[![Python Version](https://img.shields.io/badge/python-3.11%2B-blue.svg)](https://www.python.org/downloads/)
[![Flask Version](https://img.shields.io/badge/Flask-3.0%2B-green.svg)](https://flask.palletsprojects.com/)
[![Gemini API](https://img.shields.io/badge/Google%20GenAI-Gemini%202.5%20Flash-orange.svg)](https://aistudio.google.com/)
[![Architecture](https://img.shields.io/badge/Architecture-Modular%20REST-purple.svg)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**ConversaAI** is a production-grade full-stack conversational AI platform built with **HTML5, CSS3, Vanilla JavaScript, Python Flask, an integrated NLP processing pipeline, and the Google Gemini API**.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Architecture & Data Flow](#3-architecture--data-flow)
4. [Technology Stack](#4-technology-stack)
5. [Project Structure](#5-project-structure)
6. [Installation & Setup](#6-installation--setup)
7. [Virtual Environment Setup](#7-virtual-environment-setup)
8. [Dependency Installation](#8-dependency-installation)
9. [Google Gemini API Key Setup](#9-google-gemini-api-key-setup)
10. [Environment Variables](#10-environment-variables)
11. [Running the Application](#11-running-the-application)
12. [REST API Endpoints](#12-rest-api-endpoints)
13. [Example API Requests & Responses](#13-example-api-requests--responses)
14. [Troubleshooting & FAQ](#14-troubleshooting--faq)
15. [Security & Isolation](#15-security--isolation)
16. [Future Improvements](#16-future-improvements)
17. [Production Deployment](#17-production-deployment)

---

## 1. Project Overview

ConversaAI provides a developer-grade conversational interface coupled with deep NLP insights and the Google Gemini large language model. Unlike basic chatbot wrappers, ConversaAI orchestrates every prompt through a multi-stage NLP pipeline before querying Gemini, giving users real-time visibility into intent detection, topic taxonomy extraction, and token metrics.

---

## 2. Key Features

- **Strict Key Isolation**: The Google Gemini API key resides strictly on the Flask backend; no frontend scripts ever touch the private API credentials.
- **Real-Time NLP Pipeline**:
  - Text Normalization & Sanitization
  - Hierarchical Intent Classification (`coding_question`, `technical_question`, `greeting`, `general_information`, etc.)
  - Domain Topic Extraction (Python, Flask, NLP, RAG, LLM, Machine Learning, SQL, AWS, etc.)
  - Context & Token Metrics
- **Interactive 3-Column UI Layout**:
  - **Left Sidebar**: Conversation history (Today / Previous Days), instant search filter, inline rename modal, deletion, and new chat creation.
  - **Center Chat**: Smooth message list, welcome screen with 4 clickable suggestion prompt cards, multi-turn dialogue, markdown formatting, syntax highlighting with "Copy Code", and response regeneration.
  - **Right Context Panel**: Live conversation intelligence, intent badges, topic tag clouds, token counters, and an animated processing pipeline visualization.
- **Rich Markdown & Syntax Highlighting**: Headings, lists, tables, blockquotes, inline pills, and multi-language syntax-highlighted code blocks with dedicated copy triggers.
- **Theme Toggle**: Polished Dark Charcoal (`#0B0D12`) and Clean Light (`#F7F8FA`) modes with LocalStorage persistence.
- **Fully Responsive**: Adapts seamlessly to Desktop (3 columns), Tablet (collapsible drawers), and Mobile (full-screen chat with sliding drawer).

---

## 3. Architecture & Data Flow

```text
┌───────────────────────────────────────────────────────────────┐
│                      ConversaAI Client                        │
│               (HTML5 / CSS3 / Vanilla JS ES6+)                │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               │ JSON Payload (HTTP POST /api/chat)
                               ▼
┌───────────────────────────────────────────────────────────────┐
│                     Flask REST Backend                        │
│                 (App Factory / Blueprints)                    │
└──────────────┬───────────────────────────────┬────────────────┘
               │                               │
               ▼                               ▼
┌──────────────────────────────┐ ┌──────────────────────────────┐
│         NLP Service          │ │     Conversation Memory      │
│ • Text Normalization         │ │ • Multi-turn Context Sync    │
│ • Intent Classification      │ │ • Thread-safe Store          │
│ • Topic Extraction           │ │ • Session Analytics          │
└──────────────┬───────────────┘ └─────────────┬────────────────┘
               │                               │
               └───────────────┬───────────────┘
                               │
                               ▼
┌───────────────────────────────────────────────────────────────┐
│                      Gemini Service                           │
│     System Instructions + Augmented Context + GenAI SDK       │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               ▼
┌───────────────────────────────────────────────────────────────┐
│                      Google Gemini API                        │
│             (gemini-2.5-flash / gemini-2.0-flash)             │
└───────────────────────────────────────────────────────────────┘
```

---

## 4. Technology Stack

### Frontend
- **HTML5**: Semantic tags, ARIA accessibility attributes, modular layout.
- **CSS3**: Vanilla CSS variables, Glassmorphism (`backdrop-filter`), flexbox/grid, keyframe animations.
- **JavaScript**: Vanilla ES6+ without React, Vue, or Angular. Fetch API for asynchronous communications.
- **Libraries (CDN)**:
  - `marked.js` — Markdown parser
  - `highlight.js` — Syntax highlighter
  - `DOMPurify` — XSS sanitizer
  - `FontAwesome 6` — SaaS iconography

### Backend
- **Python 3.11+**
- **Flask 3.0+** with Blueprint architecture
- **Flask-CORS** for cross-origin management
- **Pydantic** / Schema Validation for request integrity
- **python-dotenv** for secure environment variable loading
- **google-genai** (Official modern Gemini SDK)
- **Gunicorn** for production WSGI serving

---

## 5. Project Structure

```text
conversa-ai/
│
├── app/
│   ├── __init__.py                # Flask application factory
│   │
│   ├── models/
│   │   ├── __init__.py
│   │   └── chat_models.py         # Pydantic request/response schemas
│   │
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── chat.py                # /api/chat, /api/conversations routes
│   │   └── health.py              # /api/health route
│   │
│   ├── services/
│   │   ├── __init__.py
│   │   ├── nlp_service.py         # NLP text normalization, intent & topic extraction
│   │   ├── gemini_service.py      # Google GenAI SDK integration & persona prompt
│   │   └── conversation_service.py # Thread-safe multi-turn conversation memory
│   │
│   └── utils/
│       ├── __init__.py
│       └── helpers.py             # Sanitization, UUID, and error handlers
│
├── frontend/
│   ├── index.html                 # Main Single Page App HTML
│   ├── css/
│   │   └── style.css              # Custom CSS3 design system & theme variables
│   └── js/
│       └── app.js                 # Vanilla JS controller & REST API client
│
├── run.py                         # Application runner & WSGI entrypoint
├── app.py                         # Direct compatibility alias
├── .env                           # Local environment variables (do not commit)
├── .env.example                   # Template environment variables
├── .gitignore                     # Git ignore rules
├── requirements.txt               # Python package dependencies
└── README.md                      # Documentation
```

---

## 6. Installation & Setup

Clone the repository to your local system:

```bash
git clone <repository_url> conversa-ai
cd conversa-ai
```

---

## 7. Virtual Environment Setup

Create and activate a Python virtual environment:

### Windows (PowerShell / Command Prompt)
```powershell
python -m venv venv
venv\Scripts\activate
```

### Linux / macOS
```bash
python3 -m venv venv
source venv/bin/activate
```

---

## 8. Dependency Installation

Install all required packages from `requirements.txt`:

```bash
pip install -r requirements.txt
```

---

## 9. Google Gemini API Key Setup

1. Visit [Google AI Studio](https://aistudio.google.com/) and sign in with your Google account.
2. Click **Get API Key** and generate a new API key.
3. Copy the API key.

---

## 10. Environment Variables

Create a `.env` file in the project root by copying `.env.example`:

```bash
cp .env.example .env
```

Configure your variables in `.env`:

```ini
# Google Gemini API Key
GEMINI_API_KEY=your_actual_gemini_api_key_here

# Gemini Model Selection
GEMINI_MODEL=gemini-2.5-flash

# Flask Secret Key
FLASK_SECRET_KEY=conversa-ai-super-secret-key-change-in-production

# Server Settings
FLASK_DEBUG=False
FLASK_HOST=127.0.0.1
PORT=5000
```

---

## 11. Running the Application

### Development Server
```bash
python run.py
```
Open your browser and navigate to:
```text
http://127.0.0.1:5000
```

### Production Server (with Gunicorn on Linux/macOS)
```bash
gunicorn run:app --workers 4 --bind 0.0.0.0:5000
```

### Production Server (on Windows using Waitress)
```bash
pip install waitress
waitress-serve --port=5000 run:app
```

---

## 12. REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Main conversational endpoint (accepts user prompt, runs NLP, calls Gemini) |
| `POST` | `/api/chat/regenerate` | Regenerates the latest assistant response in a session |
| `GET` | `/api/conversations` | Lists all active conversations with previews and counts |
| `POST` | `/api/conversations` | Creates a new conversation container |
| `GET` | `/api/conversations/<id>` | Retrieves conversation history and statistics |
| `PUT` | `/api/conversations/<id>` | Renames an existing conversation title |
| `DELETE` | `/api/conversations/<id>` | Deletes a conversation session |
| `GET` | `/api/health` | Health check endpoint reporting API status and model |

---

## 13. Example API Requests & Responses

### POST `/api/chat`

#### Request Payload:
```json
{
  "message": "Explain how RAG works with embeddings",
  "conversation_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}
```

#### Response Payload:
```json
{
  "response": "Retrieval-Augmented Generation (RAG) is an architectural pattern that combines...",
  "conversation_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "intent": "technical_question",
  "topics": [
    "RAG",
    "NLP",
    "LLM"
  ],
  "timestamp": "2026-08-27T09:16:45.123456Z",
  "stats": {
    "total_messages": 2,
    "user_messages": 1,
    "ai_messages": 1,
    "intent": "technical_question",
    "topics": ["RAG", "NLP", "LLM"],
    "model": "gemini-2.5-flash"
  }
}
```

### GET `/api/health`

#### Response:
```json
{
  "status": "healthy",
  "gemini": "connected",
  "model": "gemini-2.5-flash",
  "version": "1.0.0",
  "active_conversations": 4
}
```

---

## 14. Troubleshooting & FAQ

### 1. "Gemini API Key Required" warning in chat:
- Ensure `.env` exists in the root directory and contains `GEMINI_API_KEY=your_key`.
- Restart the Flask server after modifying `.env`.

### 2. Port 5000 is already in use:
- Set `PORT=5050` in `.env` and restart `python run.py`.

### 3. Rate Limit / Quota Exceeded (HTTP 429):
- The app catches rate limits gracefully and suggests retrying in a moment. You can also switch `GEMINI_MODEL=gemini-1.5-flash` or `gemini-2.0-flash` in `.env`.

---

## 15. Security & Isolation

1. **Zero Frontend Secret Exposure**: No API keys are embedded or sent to JavaScript clients.
2. **Input Sanitization**: Client messages are sanitized and normalized on the backend prior to processing.
3. **Safe Exception Handling**: Internal stack traces, raw tracebacks, and configuration files are never returned to clients.
4. **CORS Restrictions**: Configurable CORS policies to restrict origin access.

---

## 16. Future Improvements

- [ ] PostgreSQL / Redis adapter for persistent multi-user database storage.
- [ ] Multimodal attachments (image analysis via Gemini Vision).
- [ ] Transformer-based intent classification model integration.
- [ ] Streaming response support via Server-Sent Events (SSE).

---

## 17. Production Deployment

### Docker Deployment
Create a `Dockerfile`:
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "4", "run:app"]
```

Build and run:
```bash
docker build -t conversa-ai .
docker run -p 5000:5000 --env-file .env conversa-ai
```

---

## License

This project is licensed under the MIT License.
