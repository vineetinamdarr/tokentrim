export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'groq';

export type TaskType =
  | 'chat'
  | 'classification'
  | 'summarisation'
  | 'code'
  | 'rag'
  | 'agentic';

export type QualityRequirement =
  | 'must_stay_frontier'
  | 'good_enough'
  | 'cheapest_that_works';

export type QualityTier = 1 | 2 | 3;

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  sizeCategory: 'flagship' | 'mid' | 'small';
  inputPer1M: number;
  outputPer1M: number;
  cacheReadMultiplier: number;
  cacheWriteMultiplier: number;
  batchDiscount: number;
  tiersByTask: Record<TaskType, QualityTier>;
  benchmarkNote: string;
}

export const PROVIDERS: { id: ProviderId; label: string }[] = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'google', label: 'Google (Gemini)' },
  { id: 'mistral', label: 'Mistral' },
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'groq', label: 'Groq (Open-Weight Llama)' },
];

export const MODELS: ModelSpec[] = [
  // OpenAI
  {
    id: 'gpt-4.1',
    name: 'GPT-4.1',
    provider: 'openai',
    providerLabel: 'OpenAI',
    sizeCategory: 'flagship',
    inputPer1M: 2.0,
    outputPer1M: 8.0,
    cacheReadMultiplier: 0.5,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 1, classification: 1, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    benchmarkNote: 'Frontier SWE-bench Verified & Chatbot Arena top tier',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    providerLabel: 'OpenAI',
    sizeCategory: 'mid',
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cacheReadMultiplier: 0.5,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 1, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    benchmarkNote: 'Strong multimodal & general reasoning on Chatbot Arena',
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o mini',
    provider: 'openai',
    providerLabel: 'OpenAI',
    sizeCategory: 'small',
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadMultiplier: 0.5,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'High JSON/schema adherence on BFCL for low-cost extraction',
  },

  // Anthropic
  {
    id: 'claude-opus-4-6',
    name: 'Claude Opus 4.6',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    sizeCategory: 'flagship',
    inputPer1M: 15.0,
    outputPer1M: 75.0,
    cacheReadMultiplier: 0.1,
    cacheWriteMultiplier: 1.25,
    batchDiscount: 0.5,
    tiersByTask: { chat: 1, classification: 1, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    benchmarkNote: 'Top-tier complex reasoning, coding & multi-step agent reliability',
  },
  {
    id: 'claude-sonnet-4-6',
    name: 'Claude Sonnet 4.6',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    sizeCategory: 'mid',
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cacheReadMultiplier: 0.1,
    cacheWriteMultiplier: 1.25,
    batchDiscount: 0.5,
    tiersByTask: { chat: 1, classification: 2, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    benchmarkNote: 'Frontier-grade SWE-bench Verified & tool use at 5x lower cost than Opus',
  },
  {
    id: 'claude-haiku-4-5',
    name: 'Claude Haiku 4.5',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    sizeCategory: 'small',
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    cacheReadMultiplier: 0.1,
    cacheWriteMultiplier: 1.25,
    batchDiscount: 0.5,
    tiersByTask: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 2, agentic: 3 },
    benchmarkNote: 'Low-latency classification & grounded Q&A with 90% cache read discount',
  },

  // Google
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'google',
    providerLabel: 'Google (Gemini)',
    sizeCategory: 'flagship',
    inputPer1M: 1.25,
    outputPer1M: 10.0,
    cacheReadMultiplier: 0.25,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 1, classification: 1, summarisation: 1, code: 1, rag: 1, agentic: 1 },
    benchmarkNote: 'Leading long-context RAG & Chatbot Arena top-5 reasoning',
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'google',
    providerLabel: 'Google (Gemini)',
    sizeCategory: 'mid',
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadMultiplier: 0.25,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    benchmarkNote: 'Strong mid-tier quality across summarization, RAG, and structured extraction',
  },
  {
    id: 'gemini-2.5-flash-lite',
    name: 'Gemini 2.5 Flash-Lite',
    provider: 'google',
    providerLabel: 'Google (Gemini)',
    sizeCategory: 'small',
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    cacheReadMultiplier: 0.25,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'Ultra-low-cost throughput for high-volume classification & tagging',
  },

  // Mistral
  {
    id: 'mistral-large-latest',
    name: 'Mistral Large',
    provider: 'mistral',
    providerLabel: 'Mistral',
    sizeCategory: 'flagship',
    inputPer1M: 2.0,
    outputPer1M: 6.0,
    cacheReadMultiplier: 1.0,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    benchmarkNote: 'Strong multilingual & European data-residency flagship on LiveCodeBench',
  },
  {
    id: 'mistral-medium-latest',
    name: 'Mistral Medium',
    provider: 'mistral',
    providerLabel: 'Mistral',
    sizeCategory: 'mid',
    inputPer1M: 0.4,
    outputPer1M: 2.0,
    cacheReadMultiplier: 1.0,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 2, classification: 3, summarisation: 2, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'Balanced cost-to-quality ratio for mid-volume chat and summaries',
  },
  {
    id: 'mistral-small-latest',
    name: 'Mistral Small',
    provider: 'mistral',
    providerLabel: 'Mistral',
    sizeCategory: 'small',
    inputPer1M: 0.1,
    outputPer1M: 0.3,
    cacheReadMultiplier: 1.0,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'Fast, low-cost extraction and classification on La Plateforme',
  },

  // DeepSeek
  {
    id: 'deepseek-reasoner',
    name: 'DeepSeek Reasoner (R1)',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    sizeCategory: 'flagship',
    inputPer1M: 0.55,
    outputPer1M: 2.19,
    cacheReadMultiplier: 0.25,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 1, classification: 2, summarisation: 2, code: 1, rag: 2, agentic: 1 },
    benchmarkNote: 'Frontier-level LiveCodeBench & GPQA reasoning at fraction of proprietary cost',
  },
  {
    id: 'deepseek-chat',
    name: 'DeepSeek Chat (V3)',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    sizeCategory: 'mid',
    inputPer1M: 0.27,
    outputPer1M: 1.1,
    cacheReadMultiplier: 0.26,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    benchmarkNote: 'Top open-weight mid-tier performer across coding & general chat',
  },
  {
    id: 'deepseek-chat-lite',
    name: 'DeepSeek Lite',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    sizeCategory: 'small',
    inputPer1M: 0.14,
    outputPer1M: 0.28,
    cacheReadMultiplier: 0.26,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.5,
    tiersByTask: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'Economical distilled tier for routine text processing',
  },

  // Groq (Hosted Open-Weight Llama)
  {
    id: 'llama-3.3-70b-versatile',
    name: 'Llama 3.3 70B (Groq)',
    provider: 'groq',
    providerLabel: 'Groq (Open-Weight Llama)',
    sizeCategory: 'flagship',
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    cacheReadMultiplier: 1.0,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.25,
    tiersByTask: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    benchmarkNote: 'Strongest open-weight 70B class on Open LLM Leaderboard with sub-second LPU speed',
  },
  {
    id: 'llama-4-scout-17b-16e',
    name: 'Llama 4 Scout 17B (Groq)',
    provider: 'groq',
    providerLabel: 'Groq (Open-Weight Llama)',
    sizeCategory: 'mid',
    inputPer1M: 0.11,
    outputPer1M: 0.34,
    cacheReadMultiplier: 1.0,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.25,
    tiersByTask: { chat: 2, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'MoE open-weight model balancing fast conversational chat and low token cost',
  },
  {
    id: 'llama-3.1-8b-instant',
    name: 'Llama 3.1 8B (Groq)',
    provider: 'groq',
    providerLabel: 'Groq (Open-Weight Llama)',
    sizeCategory: 'small',
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    cacheReadMultiplier: 1.0,
    cacheWriteMultiplier: 1.0,
    batchDiscount: 0.25,
    tiersByTask: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    benchmarkNote: 'Lowest-cost hosted inference ($0.05/1M in) for simple classification & routing',
  },
];

export function getModelById(id: string): ModelSpec | undefined {
  return MODELS.find((m) => m.id === id);
}

export function maxAllowedTier(req: QualityRequirement): QualityTier {
  if (req === 'must_stay_frontier') return 1;
  if (req === 'good_enough') return 2;
  return 3;
}
