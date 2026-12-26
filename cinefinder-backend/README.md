# CineFinder Backend

FastAPI REST API for CineFinder movie discovery, regional streaming availability, authentication, watchlists, and authorized download tracking.

## Setup (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Update `.env` with your generated `JWT_SECRET_KEY` and `TMDB_ACCESS_TOKEN` (used starting in Stage 4).

## Run Development Server

```powershell
uvicorn app.main:app --reload --port 8000
```

- Health endpoint: `http://127.0.0.1:8000/health`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`
