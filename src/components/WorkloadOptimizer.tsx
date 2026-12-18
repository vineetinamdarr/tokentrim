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
  Share2,
  Copy,
  Check,
  Mail,
  Activity,
  Terminal,
} from 'lucide-react';
import { MODELS, PROVIDERS, ProviderId, QualityRequirement, TaskType } from '@/lib/models';
import { optimizeWorkload, WorkloadLineInput } from '@/lib/costEngine';

const STORAGE_KEY = 'tokentrim_workloads_v1';
const STORAGE_EVENT = 'tokentrim-storage-change';

interface EditableLine extends WorkloadLineInput {
  inferredFields?: string[];
}

const TASK_OPTIONS: { value: TaskType; label: string }[] = [
  { value: 'chat', label: 'Chat / Assistant' },
  { value: 'classification', label: 'Classification' },
  { value: 'summarisation', label: 'Summarisation' },
  { value: 'code', label: 'Code Generation' },
  { value: 'rag', label: 'RAG / Grounded Q&A' },
  { value: 'agentic', label: 'Agentic / Multi-Step' },
];

const QUALITY_OPTIONS: { value: QualityRequirement; label: string }[] = [
  { value: 'must_stay_frontier', label: 'Frontier (Tier 1)' },
  { value: 'good_enough', label: 'Balanced (Tier 1–2)' },
  { value: 'cheapest_that_works', label: 'Cheapest (Tier 1–3)' },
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

  const [savingScenario, setSavingScenario] = useState(false);
  const [shareInfo, setShareInfo] = useState<{ id: string; url: string } | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [leadEmail, setLeadEmail] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadStatus, setLeadStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const scenarioId = new URLSearchParams(window.location.search).get('scenario');
    if (!scenarioId) return;

    let cancelled = false;
    fetch('/api/scenarios/' + encodeURIComponent(scenarioId))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.lines) && data.lines.length > 0) {
          writeStoredLines(data.lines);
          setParseNotice({
            type: 'info',
            text: 'Loaded shared scenario "' + (data.title || scenarioId) + '". Edit any line to recalculate.',
          });
        }
      })
      .catch(() => {
        // leave current local lines intact
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    setShareInfo(null);
    setShareError(null);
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

  async function handleSaveShare() {
    setSavingScenario(true);
    setShareError(null);
    setShareInfo(null);
    try {
      const res = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lines[0]?.label || 'TokenTrim Estimate',
          lines,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShareError(data.error || 'Could not save scenario.');
        return;
      }
      const fullUrl = window.location.origin + data.sharePath;
      setShareInfo({ id: data.id, url: fullUrl });
    } catch {
      setShareError('Network error while saving scenario.');
    } finally {
      setSavingScenario(false);
    }
  }

  async function handleCopyShareUrl() {
    if (!shareInfo) return;
    try {
      await navigator.clipboard.writeText(shareInfo.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const ctaTier: 'enterprise_call' | 'report_email' | 'price_alert' =
    result.currentMonthlySpend >= 1000
      ? 'enterprise_call'
      : result.currentMonthlySpend >= 50
        ? 'report_email'
        : 'price_alert';

  const ctaCopy =
    ctaTier === 'enterprise_call'
      ? {
          badge: 'HIGH-SPEND TIER',
          heading: 'Book a Meterline architecture review',
          body: 'At ' + fmtUsd(result.currentMonthlySpend) + '/mo current spend, committed capacity + smart routing typically unlock the largest savings.',
          button: 'Request Review',
        }
      : ctaTier === 'report_email'
        ? {
            badge: 'MID-TIER WORKLOAD',
            heading: 'Send this breakdown to your inbox',
            body: 'Get a clean summary of model swaps, caching prefixes, and batch opportunities to share with your team.',
            button: 'Email Report',
          }
        : {
            badge: 'LEAN SPEND',
            heading: 'Get alerted when model prices drop',
            body: 'Your monthly spend is under $50/mo, so committed enterprise contracts likely aren’t worth the overhead yet. Subscribe for price-drop alerts instead.',
            button: 'Set Price Alert',
          };

  async function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!leadEmail.trim()) {
      setLeadStatus({ type: 'error', text: 'Enter a valid email address.' });
      return;
    }
    setLeadSubmitting(true);
    setLeadStatus(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: leadEmail.trim(),
          monthlySpendUsd: Number(result.currentMonthlySpend.toFixed(2)),
          monthlySavingsUsd: Number(result.totalMonthlySavingsWithMeterline.toFixed(2)),
          tier: ctaTier,
          note: leadNote.trim(),
          scenarioId: shareInfo?.id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLeadStatus({ type: 'error', text: data.error || 'Could not submit request.' });
        return;
      }
      setLeadStatus({ type: 'ok', text: 'Saved! We will follow up with your optimization details.' });
      setLeadEmail('');
      setLeadNote('');
    } catch {
      setLeadStatus({ type: 'error', text: 'Network error while submitting request.' });
    } finally {
      setLeadSubmitting(false);
    }
  }

  const isInferred = (line: EditableLine, field: string) =>
    Boolean(line.inferredFields?.includes(field));

  const rawSavingsPct =
    result.currentMonthlySpend > 0
      ? (result.totalMonthlySavingsWithMeterline / result.currentMonthlySpend) * 100
      : 0;
  const savingsPct =
    result.optimisedMonthlySpendWithMeterline > 0 && rawSavingsPct >= 99.5
      ? Math.min(99.9, Number(rawSavingsPct.toFixed(1)))
      : Math.round(rawSavingsPct);

  const leverEntries = [
    { label: '01 Downgrade', amount: result.leverTotals.downgrade, color: 'bg-zinc-200' },
    { label: '02 Caching', amount: result.leverTotals.caching, color: 'bg-zinc-400' },
    { label: '03 Batch API', amount: result.leverTotals.batch, color: 'bg-emerald-500/70' },
    { label: '04 Routing', amount: result.leverTotals.routing, color: 'bg-amber-400/80' },
    { label: '05 Meterline 20%', amount: result.leverTotals.meterlineCommitted, color: 'bg-emerald-400' },
  ];
  const maxLever = Math.max(1, ...leverEntries.map((l) => l.amount));

  return (
    <div className="relative min-h-screen">
      <div className="tt-grain" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <header className="tt-enter mb-10 flex flex-col gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-emerald-300">
              <Activity className="h-3 w-3" />
              TOKENTRIM / BY METERLINE
            </div>
            <h1 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Cut LLM API spend without breaking production.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Deterministic telemetry across 18 models and 6 providers. Sequential optimization prevents double-counting every dollar.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveShare}
              disabled={savingScenario}
              className="tt-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
            >
              <Share2 className="h-3.5 w-3.5" />
              {savingScenario ? 'Saving...' : 'Save & Share'}
            </button>
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sample
            </button>
          </div>
        </header>

        {(shareInfo || shareError) && (
          <div
            className={
              'tt-enter mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ' +
              (shareError
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200')
            }
          >
            {shareError ? (
              <span>{shareError}</span>
            ) : shareInfo ? (
              <>
                <span className="truncate font-mono">{shareInfo.url}</span>
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="tt-btn-accent inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-[11px] font-semibold"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'COPIED' : 'COPY LINK'}
                </button>
              </>
            ) : null}
          </div>
        )}

        <section className="tt-enter tt-delay-1 mb-8 grid gap-4 lg:grid-cols-12">
          <div className="tt-panel rounded-2xl p-6 lg:col-span-5 flex flex-col justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Projected Monthly Bill
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-mono text-5xl font-bold tracking-tight text-emerald-400 tabular-nums">
                  {fmtUsd(result.optimisedMonthlySpendWithMeterline)}
                </span>
                <span className="font-mono text-sm text-zinc-500 line-through tabular-nums">
                  {fmtUsd(result.currentMonthlySpend)}
                </span>
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-medium text-emerald-300 tabular-nums">
                -{savingsPct}% total reduction with Meterline (20% off)
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
              <div>
                <p className="font-mono text-[11px] text-zinc-500">Direct APIs</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-white tabular-nums">
                  {fmtUsd(result.optimisedMonthlySpend)}
                </p>
              </div>
              <div>
                <p className="font-mono text-[11px] text-zinc-500">Est. Annual Saved</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-emerald-300 tabular-nums">
                  {fmtUsd(result.totalAnnualSavingsWithMeterline)}
                </p>
              </div>
            </div>
          </div>

          <div className="tt-panel rounded-2xl p-6 lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold tracking-tight text-white">
                  Sequential Savings by Lever
                </h2>
                <span className="font-mono text-[11px] text-zinc-500">NO DOUBLE-COUNTING</span>
              </div>
              <div className="space-y-3.5">
                {leverEntries.map((lever) => {
                  const widthPct =
                    lever.amount > 0 ? Math.max(3, Math.round((lever.amount / maxLever) * 100)) : 0;
                  return (
                    <div
                      key={lever.label}
                      className="grid grid-cols-[128px_1fr_88px] items-center gap-3 text-xs"
                    >
                      <span className="font-mono text-[11px] text-zinc-400">{lever.label}</span>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className={'h-full rounded-full transition-all duration-500 ' + lever.color}
                          style={{ width: widthPct + '%' }}
                        />
                      </div>
                      <span className="text-right font-mono text-xs font-medium text-white tabular-nums">
                        {fmtUsd(lever.amount)}/mo
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="tt-enter tt-delay-2 tt-panel mb-10 rounded-2xl p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-zinc-200">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              PLAIN-ENGLISH WORKLOAD INTAKE
            </div>
            <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {promptText.length}/1200
            </span>
          </div>
          <textarea
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            rows={2}
            maxLength={1200}
            placeholder="e.g. Support chatbot on Claude Opus (~40k reqs/mo, 70% repeated system prompt) + overnight tagger on GPT-4o (150k reqs/mo, cheapest model is fine)."
            className="tt-input w-full rounded-xl p-3.5 text-sm text-zinc-100 placeholder:text-zinc-600"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">
              Inferred parameters are highlighted in amber for review before relying on estimates.
            </p>
            <button
              type="button"
              onClick={handleParseWorkload}
              disabled={parsing}
              className="tt-btn-accent inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {parsing ? 'Extracting...' : 'Auto-fill with AI'}
            </button>
          </div>
          {parseNotice && (
            <div
              className={
                'mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ' +
                (parseNotice.type === 'error'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200')
              }
            >
              {parseNotice.type === 'error' ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              )}
              <span>{parseNotice.text}</span>
            </div>
          )}
        </section>

        <section className="tt-enter tt-delay-3 mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold tracking-tight text-white">
              Workload Lines{' '}
              <span className="font-mono text-sm font-normal text-zinc-500">
                ({lines.length}/8)
              </span>
            </h2>
            <button
              type="button"
              onClick={addLine}
              disabled={lines.length >= 8}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Line
            </button>
          </div>

          <div className="space-y-4">
            {lines.map((line, index) => {
              const providerModels = MODELS.filter((m) => m.provider === line.provider);
              return (
                <div key={line.id} className="tt-panel tt-panel-hover rounded-2xl p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex flex-1 items-center gap-3">
                      <span className="font-mono text-[11px] text-zinc-600 tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        value={line.label}
                        onChange={(e) => updateLine(line.id, 'label', e.target.value)}
                        placeholder={'Workload ' + (index + 1)}
                        className="tt-input w-full max-w-sm rounded-lg px-3 py-1.5 font-display text-sm font-semibold text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      disabled={lines.length <= 1}
                      className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-30"
                      aria-label="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Provider
                        {isInferred(line, 'provider') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <select
                        value={line.provider}
                        onChange={(e) => updateLine(line.id, 'provider', e.target.value as ProviderId)}
                        className="tt-input w-full rounded-lg px-2.5 py-2 text-sm"
                      >
                        {PROVIDERS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Current Model
                        {isInferred(line, 'modelId') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <select
                        value={line.modelId}
                        onChange={(e) => updateLine(line.id, 'modelId', e.target.value)}
                        className="tt-input w-full rounded-lg px-2.5 py-2 text-sm"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (${m.inputPer1M}/${m.outputPer1M})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Task Type
                        {isInferred(line, 'taskType') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <select
                        value={line.taskType}
                        onChange={(e) => updateLine(line.id, 'taskType', e.target.value as TaskType)}
                        className="tt-input w-full rounded-lg px-2.5 py-2 text-sm"
                      >
                        {TASK_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Quality Bar
                        {isInferred(line, 'qualityRequirement') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <select
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateLine(line.id, 'qualityRequirement', e.target.value as QualityRequirement)
                        }
                        className="tt-input w-full rounded-lg px-2.5 py-2 text-sm"
                      >
                        {QUALITY_OPTIONS.map((q) => (
                          <option key={q.value} value={q.value}>
                            {q.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Requests / Mo
                        {isInferred(line, 'requestsPerMonth') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={line.requestsPerMonth}
                        onChange={(e) =>
                          updateLine(line.id, 'requestsPerMonth', Math.max(0, Number(e.target.value)))
                        }
                        className="tt-input w-full rounded-lg px-2.5 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Avg Input Tokens
                        {isInferred(line, 'avgInputTokens') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateLine(line.id, 'avgInputTokens', Math.max(0, Number(e.target.value)))
                        }
                        className="tt-input w-full rounded-lg px-2.5 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                        Avg Output Tokens
                        {isInferred(line, 'avgOutputTokens') && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                            INF
                          </span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(line.id, 'avgOutputTokens', Math.max(0, Number(e.target.value)))
                        }
                        className="tt-input w-full rounded-lg px-2.5 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                          Cache %
                          {isInferred(line, 'cachedPrefixPct') && (
                            <span className="rounded bg-amber-500/15 px-1 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                              INF
                            </span>
                          )}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={line.cachedPrefixPct}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              'cachedPrefixPct',
                              Math.min(100, Math.max(0, Number(e.target.value)))
                            )
                          }
                          className="tt-input w-full rounded-lg px-2 py-2 font-mono text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                          Batch %
                          {isInferred(line, 'batchEligiblePct') && (
                            <span className="rounded bg-amber-500/15 px-1 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                              INF
                            </span>
                          )}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={line.batchEligiblePct}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              'batchEligiblePct',
                              Math.min(100, Math.max(0, Number(e.target.value)))
                            )
                          }
                          className="tt-input w-full rounded-lg px-2 py-2 font-mono text-sm tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold tracking-tight text-white">
            Model Recommendations
          </h2>
          {result.lines.map((item) => (
            <div key={item.lineId} className="tt-panel rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">{item.label}</h3>
                  <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-zinc-400">
                    <span>{item.currentModel.name}</span>
                    <ArrowRight className="h-3 w-3 text-zinc-600" />
                    <span className="font-semibold text-emerald-400">{item.recommendedModel.name}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs text-zinc-500 line-through tabular-nums">
                    {fmtUsd(item.currentMonthlyCost)}/mo
                  </p>
                  <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
                    {fmtUsd(item.optimisedMonthlyCostWithMeterline)}/mo
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">{item.reason}</p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                      <th className="pb-2.5 pr-4 font-medium">Model</th>
                      <th className="pb-2.5 pr-4 font-medium">Provider</th>
                      <th className="pb-2.5 pr-4 font-medium">Base / Mo</th>
                      <th className="pb-2.5 font-medium">Tier & Trade-off</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {item.topThreeOptions.map((opt) => (
                      <tr key={opt.modelId} className="transition-colors hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-4 font-medium text-white">{opt.modelName}</td>
                        <td className="py-2.5 pr-4 text-zinc-400">{opt.providerLabel}</td>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-zinc-100 tabular-nums">
                          {fmtUsd(opt.monthlyCost)}
                        </td>
                        <td className="py-2.5 text-zinc-400">{opt.tradeOff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          <div className="tt-panel mt-8 rounded-2xl border-emerald-500/20 p-6 sm:p-8">
            <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-zinc-300">
              {ctaCopy.badge}
            </span>
            <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white">
              {ctaCopy.heading}
            </h3>
            <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">{ctaCopy.body}</p>
            <form onSubmit={handleLeadSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
              <input
                type="email"
                required
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                placeholder="you@company.com"
                className="tt-input flex-1 rounded-lg px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
              <input
                type="text"
                value={leadNote}
                onChange={(e) => setLeadNote(e.target.value)}
                placeholder="Optional note (e.g., latency target)"
                className="tt-input flex-1 rounded-lg px-3.5 py-2.5 text-sm placeholder:text-zinc-600"
              />
              <button
                type="submit"
                disabled={leadSubmitting}
                className="tt-btn-primary inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" />
                {leadSubmitting ? 'Sending...' : ctaCopy.button}
              </button>
            </form>
            {leadStatus && (
              <p
                className={
                  'mt-3 font-mono text-xs ' +
                  (leadStatus.type === 'ok' ? 'text-emerald-400' : 'text-amber-300')
                }
              >
                {leadStatus.text}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}