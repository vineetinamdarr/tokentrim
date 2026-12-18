import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSql } from '@/lib/db';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5;
const ipHits = new Map<string, number[]>();

const LeadSchema = z.object({
  email: z.string().trim().email().max(160),
  monthlySpendUsd: z.number().finite().min(0).max(100_000_000),
  monthlySavingsUsd: z.number().finite().min(0).max(100_000_000),
  tier: z.enum(['enterprise_call', 'report_email', 'price_alert']),
  note: z.string().trim().max(400).optional().default(''),
  scenarioId: z.string().regex(/^[a-zA-Z0-9-]{4,36}$/).optional().nullable(),
});

function isAllowed(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return true;
}

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : (req.headers.get('x-real-ip') || 'unknown');
  if (!isAllowed(ip)) {
    return NextResponse.json(
      { error: 'Too many submissions. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      {
        error: 'Database is not configured yet (DATABASE_URL missing). Configure Neon to persist submissions.',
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

  const parsed = LeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter a valid work email address.' },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID().slice(0, 12);
  try {
    await sql`
      INSERT INTO leads (id, email, monthly_spend_usd, monthly_savings_usd, tier, note, scenario_id)
      VALUES (
        ${id},
        ${parsed.data.email},
        ${parsed.data.monthlySpendUsd},
        ${parsed.data.monthlySavingsUsd},
        ${parsed.data.tier},
        ${parsed.data.note},
        ${parsed.data.scenarioId ?? null}
      )
    `;

    return NextResponse.json({ id, saved: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to save request. Verify db/schema.sql has been applied in Neon.' },
      { status: 500 }
    );
  }
}