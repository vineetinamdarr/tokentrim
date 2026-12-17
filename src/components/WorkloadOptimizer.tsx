'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { MODELS, PROVIDERS, ProviderId, QualityRequirement, TaskType } from '@/lib/models';
import { optimizeWorkload, WorkloadLineInput } from '@/lib/costEngine';

const STORAGE_KEY = 'tokentrim_workloads_v1';

interface EditableLine extends WorkloadLineInput {
  inferredFields?: string[];
}

const TASK_OPTIONS: { value: TaskType; label: string }[] = [
  { value: 'chat', label: 'Chat / Assistant' },
  { value: 'classification', label: 'Classification / Tagging' },
  { value: 'summarisation', label: 'Summarisation' },
  { value: 'code', label: 'Code Generation' },
  { value: 'rag', label: 'RAG / Grounded Q&A' },
  { value: 'agentic', label: 'Agentic / Multi-Step' },
];

const QUALITY_OPTIONS: { value: QualityRequirement; label: string }[] = [
  { value: 'must_stay_frontier', label: 'Must stay frontier (Tier 1)' },
  { value: 'good_enough', label: 'Good enough is fine (Tier 1-2)' },
  { value: 'cheapest_that_works', label: 'Cheapest that works (Tier 1-3)' },
];

const DEFAULT_LINES: EditableLine[] = [
  {
    id: 'default-1',
    label: 'Customer Support Copilot',
    provider: 'anthropic',
    modelId: 'claude-opus-4-6',
    requestsPerMonth: 40000,
    avgInputTokens: 2500,
    avgOutputTokens: 400,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    cachedPrefixPct: 70,
    batchEligiblePct: 0,
    inferredFields: [],
  },
  {
    id: 'default-2',
    label: 'Nightly Ticket Tagger',
    provider: 'openai',
    modelId: 'gpt-4o',
    requestsPerMonth: 150000,
    avgInputTokens: 600,
    avgOutputTokens: 80,
    taskType: 'classification',
    qualityRequirement: 'cheapest_that_works',
    cachedPrefixPct: 20,
    batchEligiblePct: 100,
    inferredFields: [],
  },
];

function fmtUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

function createBlankLine(): EditableLine {
  return {
    id: 'line-' + Math.random().toString(36).slice(2, 9),
    label: 'New Workload',
    provider: 'openai',
    modelId: 'gpt-4o',
    requestsPerMonth: 50000,
    avgInputTokens: 1500,
    avgOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    cachedPrefixPct: 0,
    batchEligiblePct: 0,
    inferredFields: [],
  };
}

const STORAGE_EVENT = 'tokentrim-storage-change';
let cachedRawJson: string | null | undefined = undefined;
let cachedParsedLines: EditableLine[] = [];

function readStoredLines(fallback: EditableLine[]): EditableLine[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawJson && cachedParsedLines.length > 0) {
      return cachedParsedLines;
    }
    cachedRawJson = raw;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedParsedLines = parsed;
        return cachedParsedLines;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  cachedParsedLines = fallback;
  return cachedParsedLines;
}

function writeStoredLines(next: EditableLine[]): void {
  cachedParsedLines = next;
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(next);
    cachedRawJson = serialized;
    window.localStorage.setItem(STORAGE_KEY, serialized);
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // ignore quota errors
  }
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}
export default function WorkloadOptimizer() {
  const lines = useSyncExternalStore(
    subscribeStorage,
    () => readStoredLines(DEFAULT_LINES),
    () => DEFAULT_LINES
  );
  const setLines = (updater: EditableLine[] | ((prev: EditableLine[]) => EditableLine[])) => {
    const current = readStoredLines(DEFAULT_LINES);
    const next = typeof updater === 'function' ? updater(current) : updater;
    writeStoredLines(next);
  };
  const [promptText, setPromptText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseNotice, setParseNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  useEffect(() => {
    writeStoredLines(lines);
  }, [lines]);

  const result = useMemo(() => optimizeWorkload(lines), [lines]);

  function updateLine<K extends keyof EditableLine>(id: string, key: K, value: EditableLine[K]) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const next: EditableLine = { ...line, [key]: value };
        if (key === 'provider') {
          const firstModel = MODELS.find((m) => m.provider === (value as ProviderId));
          if (firstModel) next.modelId = firstModel.id;
        }
        if (line.inferredFields?.includes(String(key))) {
          next.inferredFields = line.inferredFields.filter((f) => f !== String(key));
        }
        return next;
      })
    );
  }

  function addLine() {
    if (lines.length >= 8) return;
    setLines((prev) => [...prev, createBlankLine()]);
  }

  function removeLine(id: string) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  }

  function resetDefaults() {
    setLines(DEFAULT_LINES);
    setParseNotice(null);
  }

  async function handleParseWorkload() {
    if (!promptText.trim()) {
      setParseNotice({ type: 'error', text: 'Enter a short description of your LLM workloads first.' });
      return;
    }
    setParsing(true);
    setParseNotice(null);
    try {
      const res = await fetch('/api/parse-workload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = await res.json();
      if (!res.ok || data.fallbackToManual || !Array.isArray(data.lines)) {
        setParseNotice({
          type: 'error',
          text: data.error || 'AI parsing unavailable — please edit the workload lines manually below.',
        });
        return;
      }
      const mapped: EditableLine[] = data.lines.map((l: Omit<EditableLine, 'id'>, idx: number) => ({
        ...l,
        id: 'ai-' + Date.now() + '-' + idx,
      }));
      setLines(mapped);
      setParseNotice({
        type: 'info',
        text: 'Extracted ' + mapped.length + ' workload line(s). Amber badges mark inferred fields — review and edit below.',
      });
    } catch {
      setParseNotice({
        type: 'error',
        text: 'Network error while parsing — continue with the manual form below.',
      });
    } finally {
      setParsing(false);
    }
  }

  const isInferred = (line: EditableLine, field: string) =>
    Boolean(line.inferredFields?.includes(field));

  const savingsPct =
    result.currentMonthlySpend > 0
      ? Math.round((result.totalMonthlySavingsWithMeterline / result.currentMonthlySpend) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              TokenTrim by Meterline
            </span>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              LLM API Cost Optimizer
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Model 18 frontier, mid-tier, and small models across 6 providers with deterministic non-double-counted savings.
            </p>
          </div>
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sample
          </button>
        </div>
      </header>

      <section className="mb-8 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-indigo-950">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          Describe your workload in plain English (optional)
        </div>
        <textarea
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          rows={3}
          maxLength={1200}
          placeholder="Example: We run a customer support chatbot on Claude Opus (~40k requests/mo, 70% repeated system prompt) and an overnight ticket tagger on GPT-4o (150k requests/mo, cheapest model is fine)."
          className="w-full rounded-xl border border-indigo-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">{promptText.length}/1200 characters</span>
          <button
            type="button"
            onClick={handleParseWorkload}
            disabled={parsing}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {parsing ? 'Extracting...' : 'Auto-fill with AI'}
          </button>
        </div>
        {parseNotice && (
          <div
            className={
              'mt-3 flex items-start gap-2 rounded-lg px-3 py-2 text-xs ' +
              (parseNotice.type === 'error'
                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                : 'bg-emerald-50 text-emerald-900 border border-emerald-200')
            }
          >
            {parseNotice.type === 'error' ? (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            )}
            <span>{parseNotice.text}</span>
          </div>
        )}
      </section>

      <section className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Workload Lines ({lines.length}/8)
          </h2>
          <button
            type="button"
            onClick={addLine}
            disabled={lines.length >= 8}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Line
          </button>
        </div>

        <div className="space-y-4">
          {lines.map((line, index) => {
            const providerModels = MODELS.filter((m) => m.provider === line.provider);
            return (
              <div
                key={line.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={line.label}
                    onChange={(e) => updateLine(line.id, 'label', e.target.value)}
                    placeholder={'Workload ' + (index + 1)}
                    className="w-full max-w-sm rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length <= 1}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                    aria-label="Remove line"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Provider
                      {isInferred(line, 'provider') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <select
                      value={line.provider}
                      onChange={(e) => updateLine(line.id, 'provider', e.target.value as ProviderId)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Current Model
                      {isInferred(line, 'modelId') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <select
                      value={line.modelId}
                      onChange={(e) => updateLine(line.id, 'modelId', e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} (${m.inputPer1M}/${m.outputPer1M})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Task Type
                      {isInferred(line, 'taskType') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <select
                      value={line.taskType}
                      onChange={(e) => updateLine(line.id, 'taskType', e.target.value as TaskType)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {TASK_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Quality Bar
                      {isInferred(line, 'qualityRequirement') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <select
                      value={line.qualityRequirement}
                      onChange={(e) => updateLine(line.id, 'qualityRequirement', e.target.value as QualityRequirement)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                    >
                      {QUALITY_OPTIONS.map((q) => (
                        <option key={q.value} value={q.value}>{q.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Requests / Month
                      {isInferred(line, 'requestsPerMonth') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={line.requestsPerMonth}
                      onChange={(e) => updateLine(line.id, 'requestsPerMonth', Math.max(0, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Avg Input Tokens
                      {isInferred(line, 'avgInputTokens') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={line.avgInputTokens}
                      onChange={(e) => updateLine(line.id, 'avgInputTokens', Math.max(0, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      Avg Output Tokens
                      {isInferred(line, 'avgOutputTokens') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">inferred</span>
                      )}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={line.avgOutputTokens}
                      onChange={(e) => updateLine(line.id, 'avgOutputTokens', Math.max(0, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                        Cache %
                        {isInferred(line, 'cachedPrefixPct') && (
                          <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800">inf</span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={line.cachedPrefixPct}
                        onChange={(e) => updateLine(line.id, 'cachedPrefixPct', Math.min(100, Math.max(0, Number(e.target.value))))}
                        className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                        Batch %
                        {isInferred(line, 'batchEligiblePct') && (
                          <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800">inf</span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={line.batchEligiblePct}
                        onChange={(e) => updateLine(line.id, 'batchEligiblePct', Math.min(100, Math.max(0, Number(e.target.value))))}
                        className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Current Monthly Spend</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{fmtUsd(result.currentMonthlySpend)}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Optimised (Direct APIs)</p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">{fmtUsd(result.optimisedMonthlySpend)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-xs font-medium text-emerald-800">With Meterline (20% off)</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">{fmtUsd(result.optimisedMonthlySpendWithMeterline)}</p>
            <p className="mt-0.5 text-xs text-emerald-700">{savingsPct}% total reduction</p>
          </div>
          <div className="rounded-2xl border border-slate-900 bg-slate-900 p-5 text-white">
            <p className="text-xs font-medium text-slate-300">Est. Annual Savings</p>
            <p className="mt-1 text-2xl font-bold">{fmtUsd(result.totalAnnualSavingsWithMeterline)}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Sequential Savings by Lever (No Double-Counting)
          </h3>
          <div className="grid gap-3 sm:grid-cols-5">
            {[
              ['1. Downgrade', result.leverTotals.downgrade],
              ['2. Caching', result.leverTotals.caching],
              ['3. Batch API', result.leverTotals.batch],
              ['4. Routing', result.leverTotals.routing],
              ['5. Meterline 20%', result.leverTotals.meterlineCommitted],
            ].map(([label, amount]) => (
              <div key={String(label)} className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">{label}</p>
                <p className="mt-1 text-base font-semibold text-slate-900">{fmtUsd(Number(amount))}/mo</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {result.lines.map((item) => (
            <div key={item.lineId} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-slate-900">{item.label}</h4>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                    <span className="font-medium">{item.currentModel.name}</span>
                    <ArrowRight className="h-3 w-3" />
                    <span className="font-semibold text-indigo-700">{item.recommendedModel.name}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500 line-through">{fmtUsd(item.currentMonthlyCost)}/mo</p>
                  <p className="text-lg font-bold text-emerald-700">{fmtUsd(item.optimisedMonthlyCostWithMeterline)}/mo</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-700">{item.reason}</p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-2 font-medium">Model Option</th>
                      <th className="pb-2 font-medium">Provider</th>
                      <th className="pb-2 font-medium">Base Cost/mo</th>
                      <th className="pb-2 font-medium">Tier & Trade-off</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {item.topThreeOptions.map((opt) => (
                      <tr key={opt.modelId}>
                        <td className="py-2 font-medium text-slate-900">{opt.modelName}</td>
                        <td className="py-2 text-slate-600">{opt.providerLabel}</td>
                        <td className="py-2 font-semibold text-slate-900">{fmtUsd(opt.monthlyCost)}</td>
                        <td className="py-2 text-slate-600">{opt.tradeOff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
