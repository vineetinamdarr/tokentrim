# Build Log — TokenTrim (by Meterline)

## Day 1
2026-12-15

**Hours worked:** 1

**Shipped today:** Initialized repository structure, selected product name (TokenTrim), mapped out the 6-provider pricing & tier architecture, and started the Day 1 build log.

**Learned:** Separating deterministic cost levers (downgrade -> caching -> batch -> routing -> committed discount) prevents double-counting savings across overlapping optimizations.

**Stuck on:** None — scoping complete; ready to scaffold Next.js + TypeScript + Neon Postgres and official pricing tables tomorrow.

**Tomorrow:** Scaffold Next.js TypeScript app, configure GitHub Actions CI, document official pricing sources in PRICING_SOURCES.md, and implement the deterministic cost engine with unit tests.

## Day 2
2026-12-16

**Hours worked:** 2

**Shipped today:** Scaffolded Next.js 16 + TypeScript + Tailwind + Vitest, configured GitHub Actions CI (.github/workflows/ci.yml), authored PRICING_SOURCES.md and MODEL_TIERS.md across 6 providers (18 models), and implemented the deterministic cost engine (src/lib/models.ts, src/lib/costEngine.ts, src/lib/intakeSchema.ts) with 9 passing unit tests and TESTS.md.

**Learned:** Applying cost levers sequentially (downgrade -> prompt caching -> batch pricing -> smart routing -> Meterline 20% committed discount) on the recommended model prevents double-counting overlapping discounts, and pinning Vitest to v3 keeps Node 20 @types/node compatibility clean.

**Stuck on:** PowerShell pipe-character mangling on an initial one-liner and vitest v5 peer-dependency range against @types/node@20; resolved by writing files via Node scripts and installing vitest@^3.2.4.

**Tomorrow:** Build the multi-line workload input form with localStorage persistence, implement the plain-English Gemini intake API with Zod schema validation, fallback handling, and hard daily spend/rate limits, and document prompts in PROMPTS.md.

## Day 3
2026-12-17

**Hours worked:** 2.5

**Shipped today:** Created PROMPTS.md, implemented /api/parse-workload with Gemini structured JSON output, Zod validation, IP rate limiting, an 8s timeout, a hard $5/day spend cap, and manual fallback, and built the multi-line workload input + results UI with localStorage persistence.

**Learned:** React 19 lint rules (react-hooks/set-state-in-effect) favor useSyncExternalStore over synchronous setState inside useEffect for localStorage state, and Next.js 16 Turbopack uses @tailwindcss/postcss without an extra turbopack loader rule.

**Stuck on:** PowerShell template-literal escaping, a UTF-8 BOM on package.json, and a stale @tailwindcss/turbopack rule in next.config.ts; resolved by writing BOM-free UTF-8 files and removing the extra loader rule so next build passes.

**Tomorrow:** Set up Neon PostgreSQL persistence, add /api/health and scenario storage, and write README.md and RETRO.md.

## Day 4
2026-12-18

**Hours worked:** 2

**Shipped today:** Added Neon schema (db/schema.sql), src/lib/db.ts, /api/health, /api/scenarios, /api/scenarios/[id], and /api/leads. Upgraded WorkloadOptimizer.tsx with Save & Share links, lever savings bars, and spend-tiered CTAs. Wrote .env.example, README.md, and RETRO.md. Deployed live to Vercel (`https://tokentrim-self.vercel.app`) with Neon Postgres initialized and `/api/health` returning `geminiConfigured: true`, `dbConfigured: true`, and `dbConnected: true`. Switched `/api/parse-workload` to `gemini-3.5-flash-lite` to fix deprecation errors, verified end-to-end AI extraction with amber `INF` badges, tested live `Save & Share` scenario links and spend-tiered CTA branches (`HIGH-SPEND TIER` and `LEAN SPEND`), and shipped the dark telemetry UI overhaul (obsidian `#0A0A0C` / `#111114` surfaces, architectural grid + SVG grain, Space Grotesk / Inter / JetBrains Mono font pairing, bento KPI card, `prefers-reduced-motion` staggered reveals, non-zero `<100%` reduction cap, and shortened Quality Bar labels).

**Learned:** Recomputing totals server-side inside `POST /api/scenarios` avoids trusting client payloads, graceful fallbacks keep CI green without secrets, and Tailwind v4 requires non-circular font variable names alongside a dark root wrapper in `page.tsx`.

**Stuck on:** PowerShell truncated a multi-line here-string (switched to string arrays written via `UTF8Encoding($false)`); initial `/api/parse-workload` fallback from deprecated `gemini-2.5-flash` (fixed by migrating to `gemini-3.5-flash-lite`); and a light outer wrapper in `page.tsx` showing behind the new dark cards (removed and bound fonts cleanly).

**Tomorrow:** Polish README.md (live URL, setup code blocks, clickable documentation links) and run final QA across the live app.

## Day 5
2026-12-19

**Hours worked:** 1

**Shipped today:** Finalized README.md with live Vercel URL, Gemini 3.5 Flash-Lite details, fixed Local Setup code fences, and clickable documentation links. Completed final QA pass across live UI, shareable scenarios, and lead capture flows.

**Learned:** Using relative Markdown links in README keeps repo navigation clean, and writing files via Node avoids PowerShell backtick/paste escaping issues.

**Stuck on:** PowerShell flattened triple-backtick fences during README update; resolved cleanly via Node fs script.

**Tomorrow:** Final submission complete.
