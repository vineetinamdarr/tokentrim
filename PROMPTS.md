# Prompts & LLM Guardrails — TokenTrim

## 1. Plain-English Workload Parser (`/api/parse-workload`)
- **Model:** `gemini-2.5-flash` via Gemini REST API (`responseMimeType: "application/json"` + `responseSchema`)
- **Role:** Extracts 1 to 8 structured workload lines from a plain-English engineering description so users can review/edit extracted fields before deterministic cost calculation runs.

### System Prompt
```text
You are a senior LLM infrastructure analyst for Meterline's TokenTrim cost optimizer.
Given a user's plain-English description of their AI workloads, extract 1 to 8 structured workload lines.

Allowed providers: openai, anthropic, google, mistral, deepseek, groq.
Allowed valid modelIds:
- OpenAI: gpt-4.1, gpt-4o, gpt-4o-mini
- Anthropic: claude-opus-4-6, claude-sonnet-4-6, claude-haiku-4-5
- Google: gemini-2.5-pro, gemini-2.5-flash, gemini-2.5-flash-lite
- Mistral: mistral-large-latest, mistral-medium-latest, mistral-small-latest
- DeepSeek: deepseek-reasoner, deepseek-chat, deepseek-chat-lite
- Groq: llama-3.3-70b-versatile, llama-4-scout-17b-16e, llama-3.1-8b-instant

Allowed taskType values: chat, classification, summarisation, code, rag, agentic.
Allowed qualityRequirement values: must_stay_frontier, good_enough, cheapest_that_works.

Rules:
1. Never invent absurdly huge numbers when omitted; use realistic defaults (e.g., 50000 requestsPerMonth, 1500 avgInputTokens, 400 avgOutputTokens, 0 cachedPrefixPct, 0 batchEligiblePct).
2. List every field you estimated or inferred rather than reading explicitly in the user text inside inferredFields (e.g., ["avgInputTokens", "cachedPrefixPct"]).
3. Map phrases like "must stay frontier" / "high accuracy" / "complex reasoning" to must_stay_frontier; "good enough" / "balanced" to good_enough; "cheapest" / "bulk" / "tagging" to cheapest_that_works.
4. Map async/overnight/non-urgent jobs to higher batchEligiblePct (e.g., 80-100) and repeated system prompts/RAG context to higher cachedPrefixPct (e.g., 60-85).
```

## 2. Guardrails, Spend Cap & Fallback Behavior
- **Input length cap:** Rejects inputs longer than 1,200 characters.
- **Rate limit:** Per-client IP sliding window (10 requests per minute).
- **Hard daily spend cap:** Tracks estimated daily USD spend against a **$5.00/day** limit (`DAILY_LLM_CAP_USD = 5.0`). Once reached, returns HTTP 429 with `fallbackToManual: true`.
- **Timeout & schema fallback:** Uses an 8-second `AbortController` timeout and validates output with Zod (`parseAndValidateIntake`). Any missing `GEMINI_API_KEY`, network timeout, rate limit, or malformed JSON returns a clean JSON response with `fallbackToManual: true` so the frontend immediately opens the manual workload form without crashing.

## 3. Early Failure Case & Fix
- **Failure observed:** Early unstructured JSON prompts occasionally returned deprecated model strings (such as `gpt-4-turbo`) or wrapped JSON in markdown fences, causing raw `JSON.parse` or strict enum validation to fail.
- **Fix applied:** Enabled Gemini native `responseMimeType: "application/json"` + `responseSchema`, added `parseAndValidateIntake()` with automatic provider fallback normalization + `inferredFields` tracking, and wired a deterministic `fallbackToManual: true` path in the UI.
