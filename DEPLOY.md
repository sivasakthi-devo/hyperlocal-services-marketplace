# Deployment Guide

This app is ready to deploy as:
- **Database**: Managed PostgreSQL (Neon, Supabase, or Railway)
- **Backend**: Spring Boot Docker container (Render or Railway)
- **Frontend**: React + Vite static app (Vercel or Netlify)

---

## 1. PostgreSQL Database (Neon / Supabase / Railway)

Create a PostgreSQL database and copy:
- JDBC URL: `jdbc:postgresql://<host>:<port>/<database>?sslmode=require`
- Username
- Password

---

## 2. Backend (Render)

1. Push your latest commit to GitHub.
2. In Render: **New → Web Service** (or **New → Blueprint** to use `render.yaml`).
3. Settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Docker`
   - **Health Check Path**: `/api/health`
4. Set environment variables:
   - `DB_URL` = your JDBC PostgreSQL URL
   - `DB_USERNAME` = database username
   - `DB_PASSWORD` = database password
   - `JWT_SECRET` = random secret, **at least 32 characters**
   - `JWT_EXPIRATION_MS` = `86400000`
   - `CORS_ALLOWED_ORIGINS` = `https://<your-vercel-app>.vercel.app` (no trailing slash; comma-separate multiple origins)
   - `ADMIN_EMAIL` = initial admin email (optional; seeds once if missing)
   - `ADMIN_PASSWORD` = strong initial admin password (8+ chars; never logged)
5. Deploy and verify `https://<your-backend>.onrender.com/api/health` returns `{"status":"ok"}`.

---

## 3. Frontend (Vercel / Netlify)

1. Import the same GitHub repository.
2. Settings:
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Set environment variable:
   - `VITE_API_URL` = `https://<your-backend>.onrender.com/api`
4. Deploy. (`vercel.json` and `public/_redirects` already handle React Router SPA refreshes.)
5. Copy the live frontend URL back into the backend's `CORS_ALLOWED_ORIGINS` variable and redeploy the backend if needed.

---

## 4. Local Run After Changes

Backend now requires environment variables (no hardcoded fallback secrets):

```powershell
$env:DB_URL="jdbc:postgresql://localhost:5432/hyperlocal_marketplace"
$env:DB_USERNAME="postgres"
$env:DB_PASSWORD="your-local-password"
$env:JWT_SECRET="replace-with-a-random-local-secret-at-least-32-chars"
mvn -f backend/pom.xml spring-boot:run
```

Frontend:

```powershell
cd frontend
npm run dev
```

*(Optionally create `frontend/.env` with `VITE_API_URL=http://localhost:8080/api`.)*
