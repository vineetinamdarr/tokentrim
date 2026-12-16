import { describe, expect, it } from 'vitest';
import { calculateRawMonthlyCost, optimizeWorkload, WorkloadLineInput } from '../costEngine';
import { getModelById, MODELS } from '../models';
import { parseAndValidateIntake } from '../intakeSchema';

describe('TokenTrim Cost Engine', () => {
  it('1. covers at least 6 providers with flagship, mid, and small tiers (18 models)', () => {
    const providers = new Set(MODELS.map((m) => m.provider));
    expect(providers.size).toBeGreaterThanOrEqual(6);
    for (const provider of providers) {
      const sizes = new Set(
        MODELS.filter((m) => m.provider === provider).map((m) => m.sizeCategory)
      );
      expect(sizes.has('flagship')).toBe(true);
      expect(sizes.has('mid')).toBe(true);
      expect(sizes.has('small')).toBe(true);
    }
  });

  it('2. computes exact baseline monthly spend from published per-token rates', () => {
    const gpt4o = getModelById('gpt-4o')!;
    const cost = calculateRawMonthlyCost(gpt4o, 1_000_000, 1000, 500);
    expect(cost).toBeCloseTo(7500, 4);
  });

  it('3. respects must_stay_frontier and never downgrades to Tier 2 or Tier 3', () => {
    const line: WorkloadLineInput = {
      id: 'l1',
      label: 'Complex code agent',
      provider: 'anthropic',
      modelId: 'claude-opus-4-6',
      requestsPerMonth: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 1000,
      taskType: 'code',
      qualityRequirement: 'must_stay_frontier',
      cachedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const result = optimizeWorkload([line]);
    const rec = result.lines[0].recommendedModel;
    expect(rec.tiersByTask.code).toBe(1);
    expect(result.lines[0].downgradeSavings).toBeGreaterThan(0);
  });

  it('4. prevents double-counting across downgrade, caching, batch, routing, and Meterline discount', () => {
    const line: WorkloadLineInput = {
      id: 'l2',
      label: 'Support bot + nightly batch',
      provider: 'anthropic',
      modelId: 'claude-opus-4-6',
      requestsPerMonth: 200_000,
      avgInputTokens: 3000,
      avgOutputTokens: 500,
      taskType: 'chat',
      qualityRequirement: 'good_enough',
      cachedPrefixPct: 80,
      batchEligiblePct: 50,
    };
    const res = optimizeWorkload([line]);
    const item = res.lines[0];

    const summedLevers =
      item.downgradeSavings +
      item.cachingSavings +
      item.batchSavings +
      item.routingSavings +
      item.meterlineCommittedSavings;

    expect(summedLevers).toBeCloseTo(
      item.currentMonthlyCost - item.optimisedMonthlyCostWithMeterline,
      5
    );
    expect(item.optimisedMonthlyCostWithMeterline).toBeGreaterThan(0);
    expect(item.optimisedMonthlyCostWithMeterline).toBeLessThan(item.currentMonthlyCost);
  });

  it('5. reports zero invented savings when already on cheapest model with no caching or batch', () => {
    const line: WorkloadLineInput = {
      id: 'l3',
      label: 'Already optimized classifier',
      provider: 'groq',
      modelId: 'llama-3.1-8b-instant',
      requestsPerMonth: 50_000,
      avgInputTokens: 300,
      avgOutputTokens: 50,
      taskType: 'classification',
      qualityRequirement: 'cheapest_that_works',
      cachedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const res = optimizeWorkload([line]);
    expect(res.totalMonthlySavings).toBe(0);
    expect(res.leverTotals.downgrade).toBe(0);
    expect(res.leverTotals.caching).toBe(0);
    expect(res.leverTotals.batch).toBe(0);
    expect(res.leverTotals.routing).toBe(0);
  });

  it('6. skips smart routing when recommended model is already Tier 3', () => {
    const line: WorkloadLineInput = {
      id: 'l4',
      label: 'Tagging pipeline',
      provider: 'openai',
      modelId: 'gpt-4.1',
      requestsPerMonth: 500_000,
      avgInputTokens: 500,
      avgOutputTokens: 50,
      taskType: 'classification',
      qualityRequirement: 'cheapest_that_works',
      cachedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const res = optimizeWorkload([line]);
    expect(res.lines[0].recommendedModel.tiersByTask.classification).toBe(3);
    expect(res.lines[0].routingSavings).toBe(0);
  });
});

describe('LLM Intake Schema Validation', () => {
  it('7. validates well-formed multi-line structured output from LLM intake', () => {
    const payload = {
      lines: [
        {
          label: 'Customer Support Bot',
          provider: 'openai',
          modelId: 'gpt-4o',
          requestsPerMonth: 40000,
          avgInputTokens: 2500,
          avgOutputTokens: 400,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          cachedPrefixPct: 70,
          batchEligiblePct: 0,
          inferredFields: ['avgInputTokens', 'avgOutputTokens', 'cachedPrefixPct'],
        },
        {
          label: 'Nightly Ticket Tagger',
          provider: 'openai',
          modelId: 'gpt-4o-mini',
          requestsPerMonth: 200000,
          avgInputTokens: 600,
          avgOutputTokens: 80,
          taskType: 'classification',
          qualityRequirement: 'cheapest_that_works',
          cachedPrefixPct: 20,
          batchEligiblePct: 100,
          inferredFields: ['avgInputTokens', 'batchEligiblePct'],
        },
      ],
    };
    const validated = parseAndValidateIntake(payload);
    expect(validated.lines).toHaveLength(2);
    expect(validated.lines[1].batchEligiblePct).toBe(100);
  });

  it('8. normalizes unknown model IDs to a valid catalog model and marks modelId as inferred', () => {
    const payload = {
      lines: [
        {
          label: 'Legacy GPT-4 workload',
          provider: 'openai',
          modelId: 'gpt-4-0613-deprecated',
          requestsPerMonth: 10000,
          avgInputTokens: 1000,
          avgOutputTokens: 250,
          taskType: 'summarisation',
          qualityRequirement: 'good_enough',
          cachedPrefixPct: 0,
          batchEligiblePct: 0,
          inferredFields: [],
        },
      ],
    };
    const validated = parseAndValidateIntake(payload);
    expect(validated.lines[0].modelId).toBe('gpt-4o');
    expect(validated.lines[0].inferredFields).toContain('modelId');
  });

  it('9. throws ZodError on malformed or missing required fields', () => {
    const invalidPayload = {
      lines: [
        {
          label: 'Broken line',
          provider: 'invalid-provider',
          requestsPerMonth: -5,
        },
      ],
    };
    expect(() => parseAndValidateIntake(invalidPayload)).toThrow();
  });
});
