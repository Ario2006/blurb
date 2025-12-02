## Blurb AI – Full‑Stack YouTube Transcript & Caption Transformation

Blurb AI is a full‑stack web app that lets you:

- Add YouTube videos by URL
- Auto‑fetch transcripts from YouTube
- Transform captions into 20+ languages and special modes (Hinglish, Romanized Hindi, Simple English, etc.) using Gemini
- Edit captions, refetch transcripts, and manage your video library
- Generate concise AI summaries of videos

This repository contains:

- `blurb-frontend` – Next.js 16 + TypeScript single‑page app
- `blurb-backend` – Node.js + Express API with PostgreSQL (Prisma) and Gemini integration

---

## Project Structure

- **Frontend**: `blurb-frontend/`
  - Next.js 16 (App Router), TypeScript, Tailwind CSS 4
  - Auth context and protected routes (`/dashboard`, `/video/[id]`, etc.)
  - Talks to the backend via `NEXT_PUBLIC_API_URL`
- **Backend**: `blurb-backend/`
  - Express 5, Prisma, PostgreSQL, JWT auth, YouTube transcript fetching
  - Gemini 2.5 Flash for caption transformation and summaries
  - Deployed to Render via `render.yaml`
- **Docs**:
  - `Project Proposal.md` – initial high‑level proposal and planned feature set

---

## Quick Start

### 1. Prerequisites

- **Node.js**: v20+ recommended
- **npm**: v10+ (comes with recent Node)
- **PostgreSQL**: any managed or local instance
- **Google Gemini API key**: for caption transformation and summaries

---

### 2. Backend Setup (`blurb-backend`)

From the project root:

```bash
cd blurb-backend
npm install
```

#### Environment Variables

Create a `.env` file in `blurb-backend/`:

```bash
cd blurb-backend
cp .env.example .env  # if you add one later; otherwise create manually
```

Minimum required variables (based on `env.js`, Prisma, and `render.yaml`):

```bash
PORT=8080
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public

JWT_SECRET=your_access_jwt_secret
JWT_REFRESH_SECRET=your_refresh_jwt_secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

NODE_ENV=development
FRONTEND_URL=http://localhost:8000

GEMINI_API_KEY=your_gemini_api_key
```

> **Note**: In production on Render, `DATABASE_URL`, `FRONTEND_URL`, and `GEMINI_API_KEY` are configured via the dashboard as shown in `render.yaml`.

#### Database Migrations

The Prisma schema (`prisma/schema.prisma`) defines `User`, `RefreshToken`, `Video`, and `Caption` models. To set up the database:

```bash
cd blurb-backend
npx prisma generate
npx prisma db push      # or: npx prisma migrate dev
```

#### Run the Backend

```bash
cd blurb-backend
npm run dev     # uses nodemon on port 8080
```

Health check:

- `GET http://localhost:8080/health` → verifies API and DB connectivity

Base API URL used by the frontend:

- `http://localhost:8080/api`

---

### 3. Frontend Setup (`blurb-frontend`)

In a second terminal:

```bash
cd blurb-frontend
npm install
```

Create `.env.local` in `blurb-frontend/`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```

Run the dev server:

```bash
cd blurb-frontend
npm run dev   # Next.js on http://localhost:8000
```

Then open `http://localhost:8000` in the browser. The root route redirects:

- If **authenticated** → `/dashboard`
- If **not authenticated** → `/login`

---

## Authentication & Security

### Backend

- JWT‑based auth with **access** and **refresh** tokens
- Tokens signed using `JWT_SECRET` and `JWT_REFRESH_SECRET`
- User model includes `email`, `password` (hashed with bcrypt), `role` (`USER`/`ADMIN`)
- Protected routes use the `authenticate` middleware, which:
  - Expects `Authorization: Bearer <accessToken>`
  - Verifies token and attaches `req.user`

Key auth endpoints (all under `/api/auth`):

- `POST /api/auth/signup` – register with `{ email, password, name? }`
- `POST /api/auth/login` – login with `{ email, password }`, returns tokens
- `POST /api/auth/logout` – invalidate a refresh token
- `POST /api/auth/refresh` – exchange refresh token for new access token
- `GET /api/auth/me` – get current user profile (requires auth)
- `PUT /api/auth/me` – update profile (requires auth)

### Frontend

- Uses `AuthContext` to store the current user and loading state
- Access token is stored in `localStorage` (`accessToken` / `refreshToken`)
- Axios instance (`src/lib/api.ts`) automatically:
  - Attaches `Authorization` header when a token exists
  - Clears tokens and redirects to `/login` on `401`
- Protected pages (e.g. `dashboard`, `video/[id]`) check `user` and redirect to `/login` if unauthenticated

---

## Core Features & Flows

### 1. Add a YouTube Video

1. Go to `/dashboard` and click **“Add YouTube Video”** (or navigate to `/add`).
2. Paste a valid YouTube URL.
3. Optionally choose a source language (defaults to `en`).
4. The frontend calls:
   - `POST /api/youtube` with `{ url, language }`
5. Backend flow:
   - Extract video ID and metadata (`youtube.service`)
   - Ensure the user hasn’t already added this video
   - Create a `Video` record with status `PROCESSING`
   - Fetch transcript using `youtube-transcript`
   - Store captions in the `Caption` table and mark video as `TRANSCRIBED`

If transcript fetch fails, the video may be created with status `FAILED` and an error message.

### 2. View and Manage Videos

- **List videos**: `GET /api/youtube`
  - Supports search, status filtering, and pagination (see `utils/pagination.js`)
  - Returned objects include `_count.captions`
- **Single video**: `GET /api/youtube/:id`
  - Includes ordered captions and counts
- **Delete video**: `DELETE /api/youtube/:id`

In the UI (dashboard):

- Search, sort (newest/oldest/title), and filter by status
- See language, caption count, and created date for each video
- Click a card or thumbnail to open `/video/[id]` and work with captions

### 3. Caption Transformation & AI Modes

Gemini integration is encapsulated in `gemini.service.js`. It supports:

- Standard translations (English, Hindi, Spanish, French, German, Portuguese, Russian, Japanese, Korean, Chinese, Arabic, Tamil, Telugu, Bengali, Marathi, Gujarati, Punjabi)
- Special modes:
  - **Hinglish** – mixed Hindi/English in Roman script
  - **Romanized Hindi** – Hindi in Roman script
  - **Formal English**
  - **Simple English**

Key endpoints:

- `GET /api/youtube/modes`
  - Returns an array of all available modes (for frontend dropdowns)
- `POST /api/youtube/:id/transform`
  - Body: `{ mode: string }` (e.g. `"hinglish"`, `"en-simple"`)
  - Uses Gemini to transform all captions in batches
  - Updates caption texts and video language; returns the updated video

### 4. Transcript Management

Refetch and keep your captions in sync with YouTube:

- `POST /api/youtube/:id/refetch`
  - Deletes existing captions
  - Re‑fetches the transcript in the desired language
  - Re‑creates captions and updates video status/language

Advanced caption operations (via `caption.controller` and `caption.service`):

- `GET /api/videos/:videoId/captions` – list with rich filtering/pagination
- `POST /api/videos/:videoId/captions` – create a caption
- `POST /api/videos/:videoId/captions/bulk` – create many at once
- `PUT /api/videos/:videoId/captions/bulk` – bulk update (e.g. reordering)
- `POST /api/videos/:videoId/captions/shift` – shift all times by an offset
- `GET /api/videos/:videoId/captions/stats` – basic statistics
- `GET /api/captions/:captionId` – get a single caption
- `PUT /api/captions/:captionId` – update
- `DELETE /api/captions/:captionId` – delete

The frontend currently exposes a subset of these operations (inline editing, deletion, etc.) via `captionApi` in `src/lib/api.ts`.

### 5. AI Summaries

- Endpoint: `GET /api/youtube/:id/summary`
  - Collects all captions for the video
  - Calls Gemini to generate a concise summary in a configurable character limit
  - Returns `{ summary }` which can be displayed in the UI

---

## Local Development Workflow

1. **Start PostgreSQL** and ensure `DATABASE_URL` is reachable.
2. **Backend**:
   - `cd blurb-backend`
   - `npm install`
   - `npx prisma db push`
   - `npm run dev`
3. **Frontend**:
   - `cd blurb-frontend`
   - `npm install`
   - Set `NEXT_PUBLIC_API_URL=http://localhost:8080/api`
   - `npm run dev`
4. Open `http://localhost:8000` and:
   - Sign up, then log in
   - Add YouTube videos
   - Transform and manage captions

---

## Deployment Notes

### Backend (Render)

- `render.yaml` defines a single web service:
  - Build: `npm install && npx prisma generate && npx prisma db push`
  - Start: `npm start`
  - Environment:
    - `NODE_ENV=production`
    - `DATABASE_URL` (manual)
    - `JWT_SECRET`, `JWT_REFRESH_SECRET` (auto‑generated)
    - `FRONTEND_URL` (set to your deployed frontend URL)
    - `GEMINI_API_KEY` (manual)

Ensure CORS in `src/index.js` is updated with your production frontend origin.

### Frontend (Vercel)

- Deploy `blurb-frontend/` to Vercel
- Set environment variable:

```bash
NEXT_PUBLIC_API_URL=https://your-backend-host/api
```

Update `FRONTEND_URL` on the backend to match the final Vercel URL so CORS is allowed.

---

## Tech Stack Summary

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS, Axios
- **Backend**: Node.js, Express 5, Prisma, PostgreSQL, JWT
- **AI**: Google Gemini 2.5 Flash for translation, transformation, and summarization
- **YouTube**: `youtube-transcript` for transcript fetching
- **Deployment**: Vercel (frontend), Render (backend), managed PostgreSQL

---

## Future Improvements (from Proposal vs. Current Implementation)

The original `Project Proposal.md` includes additional ideas (video upload, FFmpeg rendering, email verification, full analytics dashboard, etc.). The current codebase focuses on:

- YouTube URL ingestion (not direct file upload)
- Transcript fetching, transformation, and basic management
- AI‑powered summaries

Potential next steps:

- Add direct video upload and on‑video caption rendering (FFmpeg)
- Extend analytics (processing time, language distribution)
- Implement full email verification and password reset flows
- Add role‑based admin views and rate limiting


