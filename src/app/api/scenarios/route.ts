import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSql } from '@/lib/db';
import { optimizeWorkload, WorkloadLineInput } from '@/lib/costEngine';

const ScenarioLineSchema = z.object({
  id: z.string().min(1).max(60).optional(),
  label: z.string().min(1).max(80),
  provider: z.enum(['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq']),
  modelId: z.string().min(1).max(80),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: z.enum(['chat', 'classification', 'summarisation', 'code', 'rag', 'agentic']),
  qualityRequirement: z.enum(['must_stay_frontier', 'good_enough', 'cheapest_that_works']),
  cachedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
  inferredFields: z.array(z.string()).optional().default([]),
});

const CreateScenarioSchema = z.object({
  title: z.string().trim().min(1).max(80).optional().default('TokenTrim Estimate'),
  lines: z.array(ScenarioLineSchema).min(1).max(8),
});

export async function POST(req: NextRequest) {
  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      {
        error: 'Database is not configured yet (DATABASE_URL missing). Your lines remain saved in localStorage.',
        dbConfigured: false,
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = CreateScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid scenario payload.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const normalizedLines = parsed.data.lines.map((line, idx) => ({
    ...line,
    id: line.id || 's-' + (idx + 1),
  }));

  const engineInputs: WorkloadLineInput[] = normalizedLines.map((l) => ({
    id: l.id,
    label: l.label,
    provider: l.provider,
    modelId: l.modelId,
    requestsPerMonth: l.requestsPerMonth,
    avgInputTokens: l.avgInputTokens,
    avgOutputTokens: l.avgOutputTokens,
    taskType: l.taskType,
    qualityRequirement: l.qualityRequirement,
    cachedPrefixPct: l.cachedPrefixPct,
    batchEligiblePct: l.batchEligiblePct,
  }));

  // Compute savings authoritatively on the server
  const computed = optimizeWorkload(engineInputs);
  const summary = {
    currentMonthlySpend: computed.currentMonthlySpend,
    optimisedMonthlySpend: computed.optimisedMonthlySpend,
    optimisedMonthlySpendWithMeterline: computed.optimisedMonthlySpendWithMeterline,
    totalMonthlySavingsWithMeterline: computed.totalMonthlySavingsWithMeterline,
    totalAnnualSavingsWithMeterline: computed.totalAnnualSavingsWithMeterline,
    leverTotals: computed.leverTotals,
  };

  const id = crypto.randomUUID().slice(0, 12);

  try {
    await sql`
      INSERT INTO scenarios (id, title, lines_json, summary_json)
      VALUES (
        ${id},
        ${parsed.data.title},
        ${JSON.stringify(normalizedLines)}::jsonb,
        ${JSON.stringify(summary)}::jsonb
      )
    `;

    return NextResponse.json({
      id,
      title: parsed.data.title,
      sharePath: '/?scenario=' + id,
      summary,
    }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to save scenario. Make sure db/schema.sql has been applied in Neon.' },
      { status: 500 }
    );
  }
}