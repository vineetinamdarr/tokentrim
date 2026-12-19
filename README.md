# TokenTrim (by Meterline)

Deterministic LLM API cost telemetry and optimization engine. Model **18 frontier, mid-tier, and small models across 6 providers** using sequential optimization levers that prevent double-counting overlapping discounts.

**Live Demo:** [https://tokentrim-self.vercel.app](https://tokentrim-self.vercel.app)

---

## Features

- **Plain-English Workload Intake (`/api/parse-workload`):** Powered by **Gemini (`gemini-3.5-flash-lite`)** with structured JSON output, Zod validation, IP rate limiting, an 8s timeout, a hard `$5/day` spend cap, and graceful manual fallback. Inferred parameters are flagged with amber `INF` badges for review.
- **Deterministic Cost Engine (`src/lib/costEngine.ts`):** Applies cost-reduction levers strictly in order so savings are never double-counted:
  1. Model downgrade (respecting quality tier)
  2. Prompt caching
  3. Batch API pricing
  4. Smart routing
  5. Meterline 20% committed discount
- **Multi-Line Scenario Builder:** Up to 8 workload lines with `localStorage` persistence via `useSyncExternalStore`, instant client-side recalculation, and model comparison tables.
- **Shareable Neon Scenarios (`/api/scenarios`, `/api/scenarios/[id]`):** Saves workload configurations to Neon PostgreSQL with server-side total recomputation and generates shareable `?scenario=<id>` links.
- **Spend-Tiered Lead Capture (`/api/leads`):** Dynamically adapts the CTA based on monthly spend (`HIGH-SPEND TIER`, `MID-TIER WORKLOAD`, and `LEAN SPEND`).
- **Dark Telemetry UI:** Obsidian carbon surfaces (`#0A0A0C` / `#111114`), architectural grid + SVG noise grain, **Space Grotesk / Inter / JetBrains Mono** typography, bento KPI summary cards, and `prefers-reduced-motion` staggered reveals.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), TypeScript, React 19
- **Styling:** Tailwind CSS v4, Lucide icons
- **AI Parsing:** Google Gemini API (`gemini-3.5-flash-lite`)
- **Validation & Testing:** Zod, Vitest v3
- **Database:** Neon PostgreSQL (`db/schema.sql`)
- **Deployment & CI:** Vercel, GitHub Actions (`.github/workflows/ci.yml`)

---

## API Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Verifies `geminiConfigured`, `dbConfigured`, and `dbConnected` flags |
| `/api/parse-workload` | `POST` | Extracts structured workload lines from plain English via Gemini |
| `/api/scenarios` | `POST` | Recomputes totals server-side and stores a shareable scenario in Neon |
| `/api/scenarios/[id]` | `GET` | Fetches a saved scenario by ID |
| `/api/leads` | `POST` | Stores spend-tiered CTA submissions in Neon |

---

## Local Setup

1. **Install dependencies**

bash
```
npm install
```

2. **Configure environment variables**

Copy .env.example to .env.local and fill in your credentials:

```env
DATABASE_URL=postgresql://...
GEMINI_API_KEY=your_google_ai_studio_key
```

3. **Initialize Neon PostgreSQL**

Run db/schema.sql against your Neon database to create the scenarios and leads tables.

4. **Run checks & start dev server**

bash
```
npm run lint
npm run typecheck
npm test
npm run dev
```

---

## Documentation

- [BUILD_LOG.md](BUILD_LOG.md) — Day-by-day engineering log
- [PRICING_SOURCES.md](PRICING_SOURCES.md) — Official provider pricing references
- [MODEL_TIERS.md](MODEL_TIERS.md) — 18-model catalog and tier trade-offs
- [PROMPTS.md](PROMPTS.md) — Gemini extraction prompt and schema rules
- [TESTS.md](TESTS.md) — Deterministic cost engine test cases
- [RETRO.md](RETRO.md) — Project retrospective and trade-offs
