# TokenTrim — LLM API Cost Optimizer

TokenTrim helps engineering teams estimate and reduce LLM API spend across **18 models and 6 providers** (OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq). It combines optional plain-English AI intake (`gemini-2.5-flash`) with a **deterministic, sequential cost engine** so optimization levers are never double-counted.

## Features

- **Deterministic Sequential Optimization:** Downgrade -> Prompt Caching -> Batch API -> Smart Routing -> Meterline committed capacity (20% off remaining spend).
- **Plain-English AI Intake (`/api/parse-workload`):** Gemini structured JSON output + Zod validation (`parseAndValidateIntake`) with amber `inferred` badges for human review.
- **Guardrails & Fallbacks:** 1,200-char cap, per-IP rate limiting, 8s timeout, $5.00/day estimated spend cap, and automatic `fallbackToManual: true` when `GEMINI_API_KEY` is unset or fails.
- **Persistence & Sharing:** Automatic `localStorage` persistence via `useSyncExternalStore` plus optional Neon PostgreSQL shareable scenarios (`/?scenario=<id>`) and spend-tiered CTA capture (`$1,000+/mo`, `$50–$999/mo`, `<$50/mo`).
- **Visual Breakdown:** Proportional lever savings bars and top-3 alternative model comparisons per workload line.

## Tech Stack

- Next.js 16.5.2 (App Router, Turbopack), TypeScript, Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide React
- Zod, Vitest 3.2.7 (9 passing unit tests), Neon PostgreSQL (`@neondatabase/serverless`), GitHub Actions CI

## API Endpoints

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Service status + env/DB connectivity check |
| `/api/parse-workload` | `POST` | Extracts 1–8 structured workload lines via Gemini |
| `/api/scenarios` | `POST` | Recomputes savings server-side and saves scenario in Neon |
| `/api/scenarios/[id]` | `GET` | Loads a saved scenario by ID |
| `/api/leads` | `POST` | Persists spend-tiered CTA email submissions |

## Local Setup

1. `npm install`
2. `cp .env.example .env.local` (add optional `GEMINI_API_KEY` and `DATABASE_URL`; apply `db/schema.sql` in Neon once).
3. `npm run dev`
4. Verify: `npm run lint && npm run typecheck && npm test && npm run build`

## Docs

- `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `TESTS.md`, `BUILD_LOG.md`, `RETRO.md`
