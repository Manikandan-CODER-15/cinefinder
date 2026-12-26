# CineFinder

**CineFinder** is a full-stack movie discovery and legal streaming availability platform built with **React + Vite (PWA)** on the frontend and **FastAPI + SQLAlchemy (SQLite → PostgreSQL)** on the backend, powered by the official **TMDB API**.

## Important Compliance Note
- CineFinder uses legitimate movie metadata and watch-provider availability from TMDB.
- It never scrapes piracy websites, bypasses DRM, or generates unauthorized download links.
- Downloads are supported only for explicitly authorized, licensed downloadable assets.

## Project Structure

```text
Movie/
├── cinefinder-backend/       # FastAPI REST API + SQLAlchemy ORM
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models/           # SQLAlchemy tables (user, watchlist, download)
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── routers/          # API endpoint routers
│   │   ├── services/         # TMDB, watch providers, download logic
│   │   └── core/             # Security (hashing, JWT)
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
├── cinefinder-frontend/      # React + Vite + PWA
│   ├── public/
│   │   └── icons/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── README.md
└── .gitignore
```

## Development Stages
- [x] **Stage 1** – Project Setup
- [x] **Stage 2** – Frontend UI
- [x] **Stage 3** – Backend & Database
- [x] **Stage 4** – TMDB Integration
- [x] **Stage 5** – Frontend & Backend Integration
- [x] **Stage 6** – Authentication
- [x] **Stage 7** – Watchlist
- [x] **Stage 8** – Download Management
- [x] **Stage 9** – Progressive Web App (PWA)
- [x] **Stage 10** – Testing & Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Render (FastAPI + PostgreSQL) and Vercel/Netlify deployment steps.

## Quick Start (Stage 1)

### Backend
```powershell
cd cinefinder-backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```
Health check: http://127.0.0.1:8000/health  
API docs: http://127.0.0.1:8000/docs

### Frontend
```powershell
cd cinefinder-frontend
npm run dev
```
App URL: http://localhost:5173
