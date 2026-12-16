import { z } from 'zod';
import { MODELS, ProviderId, QualityRequirement, TaskType } from './models';

export const IntakeLineSchema = z.object({
  label: z.string().min(1).max(80),
  provider: z.enum(['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq']),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: z.enum(['chat', 'classification', 'summarisation', 'code', 'rag', 'agentic']),
  qualityRequirement: z.enum(['must_stay_frontier', 'good_enough', 'cheapest_that_works']),
  cachedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
  inferredFields: z.array(z.string()),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(8),
});

export type ValidatedIntakeResponse = z.infer<typeof IntakeResponseSchema>;

const VALID_MODEL_IDS = new Set(MODELS.map((m) => m.id));

const PROVIDER_FALLBACK_MODEL: Record<ProviderId, string> = {
  openai: 'gpt-4o',
  anthropic: 'claude-sonnet-4-6',
  google: 'gemini-2.5-flash',
  mistral: 'mistral-large-latest',
  deepseek: 'deepseek-chat',
  groq: 'llama-3.3-70b-versatile',
};

export function parseAndValidateIntake(rawJson: unknown): ValidatedIntakeResponse {
  const parsed = IntakeResponseSchema.parse(rawJson);
  return {
    lines: parsed.lines.map((line) => {
      if (VALID_MODEL_IDS.has(line.modelId)) {
        return line;
      }
      const fallbackModelId = PROVIDER_FALLBACK_MODEL[line.provider as ProviderId];
      const inferred = line.inferredFields.includes('modelId')
        ? line.inferredFields
        : [...line.inferredFields, 'modelId'];
      return {
        ...line,
        modelId: fallbackModelId,
        inferredFields: inferred,
      };
    }),
  };
}

export type { TaskType, QualityRequirement };
