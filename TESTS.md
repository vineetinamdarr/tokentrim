# Automated Tests — TokenTrim

All unit tests run via Vitest:

```bash
npm test
```

## Test Suite (`src/lib/__tests__/costEngine.test.ts`)

1. **6-Provider & 3-Tier Coverage:** Verifies at least 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq) each have flagship, mid, and small models (18 total).
2. **Baseline Cost Math:** Verifies exact monthly spend calculation from per-1M input/output token rates.
3. **Frontier Quality Guardrail:** Verifies `must_stay_frontier` never recommends Tier 2 or Tier 3 models.
4. **Non-Double-Counting Invariant:** Proves sequential lever savings (`downgrade + caching + batch + routing + meterlineCommitted`) equal `currentMonthlyCost - optimisedMonthlyCostWithMeterline` without double-counting.
5. **No-Invented-Savings Guard:** Verifies zero savings when a workload is already on the cheapest model with no caching or batching.
6. **Routing Deduplication Guard:** Verifies smart routing savings are `0` when the recommended model is already Tier 3.
7. **Valid Multi-Line Intake Schema:** Verifies Zod validation on structured workload lines extracted from plain-English descriptions.
8. **Unknown Model Normalization:** Verifies unrecognized model IDs map to a valid catalog model for that provider and record `modelId` in `inferredFields`.
9. **Malformed Payload Rejection:** Verifies invalid/negative/unknown-provider payloads throw validation errors so callers fall back cleanly.
