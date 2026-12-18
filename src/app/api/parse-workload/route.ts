import { NextRequest, NextResponse } from 'next/server';
import { parseAndValidateIntake } from '@/lib/intakeSchema';

const MAX_INPUT_CHARS = 1200;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const DAILY_LLM_CAP_USD = 5.0;
const REQUEST_TIMEOUT_MS = 8_000;

const ipBuckets = new Map<string, number[]>();
let dailySpendState = {
  utcDay: new Date().toISOString().slice(0, 10),
  spentUsd: 0,
};

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim() || 'unknown';
  }
  return req.headers.get('x-real-ip') || 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const existing = ipBuckets.get(ip) ?? [];
  const recent = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipBuckets.set(ip, recent);
  return true;
}

function getDailySpendUsd(): number {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpendState.utcDay !== today) {
    dailySpendState = { utcDay: today, spentUsd: 0 };
  }
  return dailySpendState.spentUsd;
}

function recordEstimatedSpend(promptChars: number, outputChars: number): void {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpendState.utcDay !== today) {
    dailySpendState = { utcDay: today, spentUsd: 0 };
  }
  const estInputTokens = Math.ceil(promptChars / 4);
  const estOutputTokens = Math.ceil(outputChars / 4);
  const estCostUsd = (estInputTokens / 1_000_000) * 0.5 + (estOutputTokens / 1_000_000) * 2.0;
  dailySpendState.spentUsd += Math.max(0.0005, estCostUsd);
}

const SYSTEM_INSTRUCTION = [
  "You are a senior LLM infrastructure analyst for Meterline's TokenTrim cost optimizer.",
  "Given a user's plain-English description of their AI workloads, extract 1 to 8 structured workload lines.",
  "",
  "Allowed providers: openai, anthropic, google, mistral, deepseek, groq.",
  "Allowed valid modelIds:",
  "- OpenAI: gpt-4.1, gpt-4o, gpt-4o-mini",
  "- Anthropic: claude-opus-4-6, claude-sonnet-4-6, claude-haiku-4-5",
  "- Google: gemini-2.5-pro, gemini-3.5-flash-lite, gemini-3.5-flash-lite-lite",
  "- Mistral: mistral-large-latest, mistral-medium-latest, mistral-small-latest",
  "- DeepSeek: deepseek-reasoner, deepseek-chat, deepseek-chat-lite",
  "- Groq: llama-3.3-70b-versatile, llama-4-scout-17b-16e, llama-3.1-8b-instant",
  "",
  "Allowed taskType values: chat, classification, summarisation, code, rag, agentic.",
  "Allowed qualityRequirement values: must_stay_frontier, good_enough, cheapest_that_works.",
  "",
  "Rules:",
  "1. Use realistic defaults when omitted: requestsPerMonth=50000, avgInputTokens=1500, avgOutputTokens=400, cachedPrefixPct=0, batchEligiblePct=0.",
  "2. Put every estimated or defaulted field name into inferredFields.",
  "3. Map frontier/accuracy/reasoning needs to must_stay_frontier, balanced needs to good_enough, and cheap/bulk/tagging needs to cheapest_that_works.",
  "4. Set higher batchEligiblePct (70-100) for overnight/async/batch descriptions and higher cachedPrefixPct (50-85) for repeated system prompts or RAG context.",
].join('\n');

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          provider: {
            type: 'STRING',
            enum: ['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq'],
          },
          modelId: { type: 'STRING' },
          requestsPerMonth: { type: 'INTEGER' },
          avgInputTokens: { type: 'INTEGER' },
          avgOutputTokens: { type: 'INTEGER' },
          taskType: {
            type: 'STRING',
            enum: ['chat', 'classification', 'summarisation', 'code', 'rag', 'agentic'],
          },
          qualityRequirement: {
            type: 'STRING',
            enum: ['must_stay_frontier', 'good_enough', 'cheapest_that_works'],
          },
          cachedPrefixPct: { type: 'NUMBER' },
          batchEligiblePct: { type: 'NUMBER' },
          inferredFields: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: [
          'label',
          'provider',
          'modelId',
          'requestsPerMonth',
          'avgInputTokens',
          'avgOutputTokens',
          'taskType',
          'qualityRequirement',
          'cachedPrefixPct',
          'batchEligiblePct',
          'inferredFields',
        ],
      },
    },
  },
  required: ['lines'],
};

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      {
        error: 'Rate limit exceeded. Please wait a minute or enter your workload manually.',
        fallbackToManual: true,
      },
      { status: 429 }
    );
  }

  let body: { prompt?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.', fallbackToManual: true },
      { status: 400 }
    );
  }

  const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!rawPrompt) {
    return NextResponse.json(
      { error: 'Please describe your workload first.', fallbackToManual: true },
      { status: 400 }
    );
  }

  if (rawPrompt.length > MAX_INPUT_CHARS) {
    return NextResponse.json(
      {
        error: 'Description exceeds 1,200 characters. Shorten it or fill the manual form below.',
        fallbackToManual: true,
      },
      { status: 400 }
    );
  }

  if (getDailySpendUsd() >= DAILY_LLM_CAP_USD) {
    return NextResponse.json(
      {
        error: 'Daily AI parsing budget ($5.00/day cap) reached. Use the manual workload form below.',
        fallbackToManual: true,
      },
      { status: 429 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'GEMINI_API_KEY is not configured. Use the manual workload form below.',
        fallbackToManual: true,
      },
      { status: 503 }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: rawPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      }),
    });

    if (!geminiRes.ok) {
      return NextResponse.json(
        {
          error: 'AI parser temporarily unavailable. Use the manual workload form below.',
          fallbackToManual: true,
        },
        { status: 502 }
      );
    }

    const geminiPayload = await geminiRes.json();
    const rawText: string | undefined = geminiPayload?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return NextResponse.json(
        {
          error: 'Empty response from AI parser. Use the manual workload form below.',
          fallbackToManual: true,
        },
        { status: 502 }
      );
    }

    recordEstimatedSpend(SYSTEM_INSTRUCTION.length + rawPrompt.length, rawText.length);

    const parsedJson = JSON.parse(rawText);
    const validated = parseAndValidateIntake(parsedJson);

    return NextResponse.json({
      lines: validated.lines,
      fallbackToManual: false,
      dailySpendUsd: Number(getDailySpendUsd().toFixed(4)),
    });
  } catch {
    return NextResponse.json(
      {
        error: 'Could not parse workload automatically. Please review or enter details manually.',
        fallbackToManual: true,
      },
      { status: 500 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
