# AGENTS.md — Aosta Ski Radar

Mobile-first Russian-language PWA for daily and live Aosta Valley ski conditions (blue & easy red slopes profile, trip window 2026-12-25 to 2027-01-03), deployed on Cloudflare Pages Free Tier.

## Tech Stack
- **Frontend:** Vite + React + TypeScript + Tailwind CSS v4 (`src/`)
- **Backend:** Cloudflare Pages Functions (`functions/api/forecast.ts`, `functions/api/status.ts`)
- **Tests:** Vitest (`src/lib/*.test.ts`)

## Key Commands
```bash
# Install dependencies
npm install

# Run unit tests (scoring engine + ski-pass comparison)
npm test

# Typecheck frontend + build production bundle into dist/
npm run build

# Typecheck Cloudflare Pages Functions
npx tsc -p functions/tsconfig.json --noEmit

# Lint
npm run lint

# Local full-stack Cloudflare Pages dev (serves dist/ + /api/* Functions)
npm run build && npm run cf:dev
# Or with live Vite HMR:
# Terminal 1: npm run dev
# Terminal 2: npx wrangler pages dev --proxy 5173
```

## Architecture & Constraints
- **Cloudflare Free Tier:** Keep `/functions/api/*` lightweight (<10 ms CPU). Never add Node-only dependencies or heavy DOM parsers (`jsdom`, `cheerio`, `puppeteer`). Use native `fetch`, `caches.default`, and lightweight regex/HTMLRewriter.
- **Caching:** `/api/forecast` caches Open-Meteo responses for 30 min (`max-age=1800`); `/api/status` caches `skilife.ski` responses for 20 min (`max-age=1200`) with a 4 s timeout and graceful `{ status: "unavailable", resorts: {} }` fallback.
- **UI Language:** All visible text, badges, tooltips, and recommendations must be natural Russian. Code, comments, and filenames remain in English.
- **Honest Data:** Never fabricate live snow/lift counts; show `"Нет данных"` when Skilife is unavailable.
