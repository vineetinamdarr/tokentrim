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
