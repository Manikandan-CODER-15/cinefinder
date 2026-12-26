# CineFinder Deployment Guide (PostgreSQL + Render + Vercel / Netlify)

This guide walks through deploying CineFinder from local development (`SQLite`) to production (`PostgreSQL` + HTTPS).

---

## 1. Backend + PostgreSQL on Render

1. Push your repository to GitHub (confirm `.env`, `.venv/`, `node_modules/`, `dist/`, and `*.db` are **not** committed).
2. In [Render](https://render.com), choose **New → Blueprint** and select this repository.
   - Render detects [cinefinder-backend/render.yaml](cinefinder-backend/render.yaml) automatically.
   - It creates a PostgreSQL database (`cinefinder-db`) and a FastAPI web service (`cinefinder-api`).
   - Notice the build command installs `"psycopg[binary]"` alongside `requirements.txt` so SQLAlchemy connects cleanly to PostgreSQL.
3. Supply the two `sync: false` secrets in the Render dashboard:
   - `TMDB_ACCESS_TOKEN` = your official TMDB v4 Read Access Token
   - `CORS_ORIGINS` = your deployed frontend URL (e.g., `https://cinefinder.vercel.app`, no trailing slash)
4. After deploy completes, open `https://<your-render-service>.onrender.com/health` and confirm:
   - `"status": "ok"`
   - `"database": "connected"`
   - `"tmdb_configured": true`

---

## 2. Frontend PWA on Vercel (or Netlify)

### Option A: Vercel
1. Import the GitHub repository in [Vercel](https://vercel.com).
2. Set **Root Directory** to `cinefinder-frontend`.
3. Vercel reads [cinefinder-frontend/vercel.json](cinefinder-frontend/vercel.json) automatically (SPA routing rewrite + `no-cache` on `sw.js` + security headers).
4. Add Environment Variables:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com`
   - `VITE_DEFAULT_REGION` = `IN`
5. Deploy, then copy your live Vercel URL back into Render's `CORS_ORIGINS` variable and redeploy the backend.

### Option B: Netlify
1. Import the repository in [Netlify](https://www.netlify.com).
2. Set **Base directory** to `cinefinder-frontend`, **Build command** to `npm run build`, and **Publish directory** to `dist`.
3. [public/_redirects](cinefinder-frontend/public/_redirects) automatically handles SPA route fallbacks (`/movie/123`, `/search`, etc.).
4. Set `VITE_API_BASE_URL` and `VITE_DEFAULT_REGION`, then deploy.

---

## 3. Production Security & Compliance Checklist

- [ ] `JWT_SECRET_KEY` is a strong random secret (never the default placeholder).
- [ ] `TMDB_ACCESS_TOKEN` exists **only** in the backend environment, never in `VITE_*` variables.
- [ ] `CORS_ORIGINS` lists only your real HTTPS frontend domain(s).
- [ ] HTTPS is enabled (required for Android/desktop PWA installability and service workers).
- [ ] TMDB attribution notice remains visible in the Footer and under Where to Watch.
- [ ] No unauthorized movie links, scrapers, or fake download buttons are added.
