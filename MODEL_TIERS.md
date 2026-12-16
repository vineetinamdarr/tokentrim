# Model Quality Tiers & Benchmark Justification

TokenTrim maps each of the 18 supported models across 3 quality tiers (Tier 1: Frontier, Tier 2: Mid-Tier, Tier 3: Small/Fast) per task type so recommendations never downgrade below the user's required quality bar.

## User Quality Requirement Mapping
- must stay frontier: Eligible models must be Tier 1 for that specific task type.
- good enough is fine: Eligible models must be Tier 1 or Tier 2 for that specific task type.
- cheapest that works: Eligible models can be Tier 1, Tier 2, or Tier 3 for that specific task type.

## Per-Task Tier Placements & Public Sources

### 1. Chat & General Assistant (chat)
- Tier 1 (Frontier): gpt-4.1, gpt-4o, claude-opus-4-6, claude-sonnet-4-6, gemini-2.5-pro, deepseek-reasoner — LMSYS Chatbot Arena (https://lmarena.ai/).
- Tier 2 (Mid-Tier): gemini-2.5-flash, mistral-large-latest, mistral-medium-latest, deepseek-chat, llama-3.3-70b-versatile, llama-4-scout-17b-16e — Open LLM Leaderboard (https://huggingface.co/spaces/open-llm-leaderboard/open_llm_leaderboard).
- Tier 3 (Small): gpt-4o-mini, claude-haiku-4-5, gemini-2.5-flash-lite, mistral-small-latest, deepseek-chat-lite, llama-3.1-8b-instant — High-volume routine chat when cheapest that works is selected.

### 2. Classification & Structured Extraction (classification)
- Tier 1 (Frontier): claude-opus-4-6, gpt-4.1, gemini-2.5-pro
- Tier 2 (Mid-Tier): claude-sonnet-4-6, gpt-4o, gemini-2.5-flash, mistral-large-latest, deepseek-chat, llama-3.3-70b-versatile
- Tier 3 (Small): gemini-2.5-flash-lite, gpt-4o-mini, claude-haiku-4-5, mistral-small-latest, llama-4-scout-17b-16e, llama-3.1-8b-instant, deepseek-chat-lite — Berkeley Function Calling Leaderboard (https://gorilla.cs.berkeley.edu/leaderboard.html).

### 3. Summarisation (summarisation)
- Tier 1 (Frontier): claude-opus-4-6, claude-sonnet-4-6, gemini-2.5-pro, gpt-4.1
- Tier 2 (Mid-Tier): gpt-4o, gemini-2.5-flash, mistral-large-latest, mistral-medium-latest, deepseek-chat, llama-3.3-70b-versatile — Gemini & provider long-context docs (https://ai.google.dev/gemini-api/docs/models).
- Tier 3 (Small): gemini-2.5-flash-lite, gpt-4o-mini, claude-haiku-4-5, mistral-small-latest, llama-4-scout-17b-16e, llama-3.1-8b-instant, deepseek-chat-lite

### 4. Code Generation (code)
- Tier 1 (Frontier): claude-opus-4-6, claude-sonnet-4-6, gpt-4.1, gemini-2.5-pro, deepseek-reasoner — SWE-bench Verified (https://www.swebench.com/) and LiveCodeBench (https://livecodebench.github.io/).
- Tier 2 (Mid-Tier): gpt-4o, deepseek-chat, gemini-2.5-flash, mistral-large-latest, llama-3.3-70b-versatile
- Tier 3 (Small): gpt-4o-mini, claude-haiku-4-5, gemini-2.5-flash-lite, mistral-small-latest, mistral-medium-latest, llama-4-scout-17b-16e, llama-3.1-8b-instant, deepseek-chat-lite

### 5. RAG / Q&A (rag)
- Tier 1 (Frontier): gemini-2.5-pro, claude-opus-4-6, claude-sonnet-4-6, gpt-4.1 — Vectara Hallucination Leaderboard (https://github.com/vectara/hallucination-leaderboard).
- Tier 2 (Mid-Tier): gpt-4o, gemini-2.5-flash, mistral-large-latest, deepseek-chat, llama-3.3-70b-versatile, claude-haiku-4-5
- Tier 3 (Small): gemini-2.5-flash-lite, gpt-4o-mini, mistral-medium-latest, mistral-small-latest, llama-4-scout-17b-16e, llama-3.1-8b-instant, deepseek-chat-lite

### 6. Agentic / Multi-Step Workflows (agentic)
- Tier 1 (Frontier): claude-opus-4-6, claude-sonnet-4-6, gpt-4.1, gemini-2.5-pro, deepseek-reasoner — Berkeley Function Calling / Tool-Use evals (https://gorilla.cs.berkeley.edu/leaderboard.html).
- Tier 2 (Mid-Tier): gpt-4o, gemini-2.5-flash, mistral-large-latest, deepseek-chat, llama-3.3-70b-versatile
- Tier 3 (Small): claude-haiku-4-5, gpt-4o-mini, gemini-2.5-flash-lite, mistral-medium-latest, mistral-small-latest, llama-4-scout-17b-16e, llama-3.1-8b-instant, deepseek-chat-lite

## Engineering Judgment Notes
- Promoted claude-sonnet-4-6 to Tier 1 on code, agentic, rag, and summarisation because its benchmark accuracy rivals frontier models at 5x lower cost than Opus.
- Kept llama-3.1-8b-instant in Tier 3 for agentic and code tasks since multi-step tool loops require stronger instruction following than 8B models consistently sustain.
