# GoldHire

GoldHire is a job search and professional networking platform that brings job seekers, employers, and administrators together. Users can discover and apply for roles, build professional profiles, connect and message, and use AI-assisted career and recruitment tools.

## What you can do

- **Job seekers:** create a profile, find jobs, apply, manage applications, and get job-match recommendations.
- **Employers:** create and manage listings, review applicants, and build a company presence.
- **Professional networking:** connect with other members, publish posts, and exchange messages.
- **AI-assisted tools:** support job matching, resume screening, and career assistance when an AI provider is configured and enabled.
- **Platform services:** use notifications, subscriptions, payments, advertisements, and administration features.

## Technology

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js 20+, Express, MongoDB, Mongoose
- **Testing:** Vitest and Testing Library (frontend); Jest (backend)

The frontend is a single-page application. Its API requests use the backend REST API under `/api/v1`. The backend is organized around routes, middleware, controllers, services, repositories, and MongoDB models.

## Requirements

- Node.js 20 or newer and npm
- MongoDB, either running locally or available through a MongoDB connection URI

## Local development

### 1. Configure the backend

Create `backend/.env` from the example only if it does not already exist. In PowerShell:

```powershell
if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
```

Edit `backend/.env` and set at least:

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Backend origin, for example `http://localhost:4090` |
| `FRONT_END_BASE_URL` | Frontend origin, for example `http://localhost:2050` |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | Private signing secret of at least 32 characters |

`CORS_ORIGIN` defaults to `FRONT_END_BASE_URL`. Set provider credentials only for services you intend to use, such as Google OAuth, SMTP email, xAI, Chapa, or Cloudinary. Optional Google sign-in also needs a matching `GOOGLE_CALLBACK_URL`.

Install dependencies and start the backend:

```powershell
cd backend
npm ci
npm run dev
```

The backend listens on port `4090` by default. Check that it is available at `http://localhost:4090/health`.

### 2. Configure and start the frontend

In another terminal, create `frontend/.env` from its example only if needed:

```powershell
if (-not (Test-Path frontend\.env)) { Copy-Item frontend\.env.example frontend\.env }
```

The example configures the Vite development server port, API base path, and backend proxy target. Start the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Open the frontend URL configured by `VITE_PORT` (the example uses `http://localhost:2050`). The Vite development server proxies API requests to `VITE_BACKEND_URL`.

### Environment variable safety

Both `.env` files are local configuration and must not be committed. The example files contain placeholders and public local-development URLs. Frontend variables prefixed with `VITE_` are embedded in the browser bundle and are **not secret**. Never put passwords, API keys, or private credentials in `frontend/.env`; keep secrets in `backend/.env` or your deployment's secret manager.

For production, set the frontend API URL and backend CORS origins to the deployed addresses. Do not rely on the Vite development proxy in production.

## Docker

The backend Compose configuration is in `backend/`. It builds and runs the API container and reads its environment from `backend/.env`. Configure `MONGODB_URI` to point to a MongoDB instance reachable by the API container before starting.

```powershell
cd backend
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose logs -f api
```

The API port is configured by `PORT` (default `4090`) and is bound to localhost. Stop the API container with:

```powershell
docker compose stop
```

## Tests and builds

Run commands from the relevant project directory.

**Frontend**

```powershell
cd frontend
npm test
npm run lint
npm run build
```

**Backend**

```powershell
cd backend
npm test
```

## Subscriptions and API

Subscription plans are managed through the authenticated administration settings. Plan details and access can be read using:

- `GET /api/v1/subscriptions/plans` — plan details
- `GET /api/v1/subscriptions/access` — effective access and remaining usage
- `POST /api/v1/subscriptions` and `POST /api/v1/subscriptions/verify` — checkout and provider-verified activation

Free and Pro usage allowances reset monthly at 00:00 UTC on the first day of the month. Employers' AI applicant-screening allowances are based on distinct jobs screened, not the number of applicants. AI features also require an enabled administrator setting and a configured provider. Advertising campaigns are separately paid; active Pro employers may receive the configured campaign discount.

The API health check is available at `/health`. API documentation is served at `/api/v1/docs`.
