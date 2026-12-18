# Retrospective — TokenTrim

## 1. What Went Well
- Separating LLM intake from deterministic pricing math kept cost estimates predictable, testable, and free of hallucinated arithmetic.
- Graceful fallbacks (`fallbackToManual: true` without `GEMINI_API_KEY`, `localStorage` without `DATABASE_URL`) kept CI and fresh clones working.
- Server-side recalculation in `POST /api/scenarios` prevents saving manipulated client totals.

## 2. Biggest Debugging & Tooling Hurdles
- **CI Typegen Mismatch:** Fixed `LayoutProps` error in `src/app/layout.tsx` and updated `typecheck` to `next typegen && tsc --noEmit`.
- **PowerShell Encoding:** Removed UTF-8 BOM from `package.json` by writing files with `[System.IO.File]::WriteAllText(..., UTF8Encoding($false))`.
- **Tailwind Config Mismatch:** Removed stale `@tailwindcss/turbopack` rule from `next.config.ts` so `@tailwindcss/postcss` handled Tailwind v4 cleanly.
- **React 19 Lint Rule:** Replaced synchronous `setState` in `useEffect` with `useSyncExternalStore` for `localStorage`.

## 3. Prompt Engineering Failure & Fix
- **Failure:** Unstructured JSON prompts occasionally returned deprecated model IDs (e.g., `gpt-4-turbo`) or markdown fences.
- **Fix:** Switched to Gemini `responseMimeType: "application/json"` + `responseSchema`, added Zod normalization with `inferredFields`, and surfaced amber review badges in the UI.

## 4. Known Limitations & Next Improvements
- In-memory rate limits and daily spend caps reset on serverless cold starts; move them to Redis/Upstash or Neon for multi-instance production.
- Add mocked integration tests for `/api/parse-workload`, `/api/scenarios`, and `/api/leads`.
