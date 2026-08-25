# HeatShield AI 🌡️

AI-powered urban heat risk intelligence platform — real-time weather data, heat-risk scoring, an AI safety assistant, live alerts, and analytics, wrapped in a polished React dashboard.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Setup Instructions](#setup-instructions)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Testing](#testing)
- [Data Sources & Honesty Notes](#data-sources--honesty-notes)
- [Known Limitations / Roadmap](#known-limitations--roadmap)

## Overview

HeatShield AI helps people understand and prepare for dangerous heat conditions in their area. A user picks or searches a location, and the app:

1. Fetches **real, live weather data** for that location
2. Runs it through a transparent **heat-risk scoring engine** (0–100 score, LOW/MODERATE/HIGH/EXTREME level, explanation, and recommendations)
3. Surfaces **real alerts** when risk crosses HIGH/EXTREME thresholds
4. Lets the user ask an **AI assistant** questions about the current conditions, grounded in the live data
5. Shows **24-hour trend analytics** and a **heat-risk grid map** around the location

## Architecture

```
frontend/          React 19 + Vite + Tailwind + Leaflet + Recharts (SPA)
backend/
  server.js        Express app entrypoint (security, logging, routing, error handling)
  routes/          Route definitions + validation/rate-limit wiring
  controllers/      Thin HTTP layer — parses request, calls services, shapes response
  services/         Business logic (heat risk scoring, AI, alerts, analytics, heatmap)
  services/weather/ Provider abstraction (OpenWeather / Open-Meteo / FortyGuard*)
  middleware/       Validation, centralized error handling, rate limiting
  db/               Lightweight file-based persistence (lowdb)
  config/           Startup environment validation
  tests/            Jest unit + integration tests
```

The **weather provider abstraction** (`services/weather/weatherProvider.js`) is the key architectural decision: every other service (heat risk, heatmap, alerts) calls a single `getCurrentWeather(lat, lon)` interface, so switching the underlying data source is a one-line config change (`WEATHER_PROVIDER` env var) rather than a rewrite.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, React Router, Leaflet, Recharts |
| Backend | Node.js, Express 5 |
| AI | Anthropic Claude API (with a deterministic heuristic fallback) |
| Weather data | OpenWeather API / Open-Meteo (free, no key required) |
| Persistence | lowdb (JSON file — no external DB server needed for a hackathon deploy) |
| Testing | Jest, Supertest |
| Security | Helmet, express-rate-limit, express-validator, CORS |

## Setup Instructions

### 1. Install dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Environment variables

```bash
cp .env.example .env
```

Then fill in the values — see [Environment Variables](#environment-variables) below for what's required vs optional.

### 3. Run it

```bash
# Terminal 1 — backend
cd backend && npm run dev      # nodemon, auto-restarts on changes
# or: npm start                # plain node

# Terminal 2 — frontend
cd frontend && npm run dev
```

Backend defaults to `http://localhost:5000`, frontend dev server to `http://localhost:5173` (Vite default).

## Environment Variables

All variables live in `backend/.env` (copy from `backend/.env.example` / root `.env.example`). **The server will refuse to start** (with a clear error message) if a required key is missing or still contains the placeholder text — this is intentional, so a misconfigured deploy fails loudly instead of silently returning broken data.

| Variable | Required? | Notes |
|---|---|---|
| `PORT` | No (default 5000) | Backend port |
| `NODE_ENV` | No | `development` / `production` / `test` |
| `WEATHER_PROVIDER` | No (default `openweather`) | `openweather`, `open-meteo`, or `fortyguard` |
| `OPENWEATHER_API_KEY` | **Yes**, unless `WEATHER_PROVIDER=open-meteo` | Also used for location search (geocoding) regardless of provider. Free tier at openweathermap.org |
| `FORTYGUARD_API_KEY` | Only if `WEATHER_PROVIDER=fortyguard` | See Known Limitations — not yet wired up |
| `ANTHROPIC_API_KEY` | No (falls back gracefully) | Real AI assistant responses. Without it, a heuristic responder is used instead |
| `ANTHROPIC_MODEL` | No (default `claude-sonnet-4-6`) | |
| `CORS_ORIGIN` | No | Comma-separated allowed origins for production. Unset = allow all (fine for local dev) |
| `DB_FILE` | No | Path to the JSON persistence file. Defaults to `backend/db/data.json` |

## API Reference

Base URL: `/api`

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Liveness check |
| GET | `/status` | Honest report of which providers are actually active (weather source, AI mode, DB health) |
| GET | `/locations/search?q=` | Geocode a place name to coordinates |
| GET | `/weather?lat=&lon=` | Current weather for a coordinate |
| GET | `/heat-risk?lat=&lon=&locationName=` | Weather + risk score/level/explanation/recommendations; may generate an alert |
| GET | `/heatmap?lat=&lon=&radiusKm=&gridSize=` | Grid of real risk-scored points around a coordinate (for the map view) |
| POST | `/chat` | AI assistant — body: `{ query, context, sessionId }` |
| GET | `/alerts` | Persisted alert history |
| GET | `/analytics/trends?lat=&lon=&location=` | 24h real hourly trend + comparison against reference cities |

All responses follow `{ success: true, data: ... }` on success, or `{ success: false, error: "...", details?: [...] }` on failure, with an appropriate HTTP status code (400 validation, 404 not found, 500 server error, 502 upstream API failure, 501 not-yet-implemented).

## Testing

```bash
cd backend
npm test              # run once
npm run test:watch    # watch mode
npm run test:coverage # with coverage report
```

41 tests across 7 suites cover the risk-scoring engine, alert deduplication logic, AI fallback behavior, weather provider error handling, geocoding, heatmap generation/caching, and full HTTP route integration (validation, error shapes, rate limiting wiring).

## Data Sources & Honesty Notes

This section exists deliberately — for a hackathon submission, being explicit about what's real vs simulated matters more than looking polished:

- **Weather data (temperature, humidity, wind, apparent temperature)** — real, live, from OpenWeather or Open-Meteo depending on `WEATHER_PROVIDER`.
- **Heat risk score** — a real, deterministic calculation (see `services/heatRiskService.js`) based on the live weather data above. Fully covered by unit tests.
- **Heatmap grid** — real: each grid point makes an actual weather lookup and is scored through the same risk engine (cached for 15 minutes to limit upstream API usage).
- **24h analytics trend** — real: pulled from Open-Meteo's hourly forecast/history endpoint (no key required) and scored per hour. Falls back to a clearly-labeled synthetic curve (`isDemoData: true`) only if the live fetch fails.
- **Alerts** — real: generated automatically when a `/heat-risk` lookup returns HIGH or EXTREME, with a 30-minute per-location cooldown to avoid duplicate spam. Persisted to disk.
- **AI Assistant** — real Anthropic Claude API call, grounded in the live weather/risk context for the selected location, when `ANTHROPIC_API_KEY` is configured. Falls back to a heuristic keyword-based responder (not a real LLM) if the key is missing or the API call fails, and the API response includes a `usedFallback` flag so the frontend can indicate this.
- **`/api/status`** — reports what's actually configured and active; it will never claim a provider (e.g. "FortyGuard") is the live data source unless that integration is genuinely implemented and wired in.

## Known Limitations / Roadmap

- **FortyGuard integration is not implemented.** An API key can be configured, but `services/weather/weatherProvider.js` returns an explicit `501 Not Implemented` for `WEATHER_PROVIDER=fortyguard` rather than faking a response. FortyGuard's public API docs are behind a JS-rendered site that couldn't be fully read during development, and the one confirmed example endpoint is an async, polygon/job-based API rather than a simple point lookup — implementing it correctly needs the real endpoint/response docs. Do not reintroduce a mocked FortyGuard client that labels random data as `source: "FORTYGUARD"` — earlier project history included exactly that, and it's misleading to present simulated data as a live third-party source.
- **Persistence is file-based (lowdb)**, which is fine for a demo/single-instance deploy but won't survive a serverless cold start on platforms like Vercel with an ephemeral filesystem, and doesn't support concurrent multi-instance writes. For a production deployment, swap `db/database.js` for a hosted DB (Postgres via Prisma/Supabase, or MongoDB Atlas) — the rest of the codebase talks to it through a small interface, so the blast radius of that change is limited.
- **No authentication / user accounts.** All alerts/history are global, not per-user.
- **Frontend heatmap/analytics wiring**: the backend now serves real data at `/api/heatmap` and `/api/analytics/trends`, but double-check the frontend pages are calling these (rather than any leftover client-side random-data generation) before treating the UI as fully live end-to-end.
