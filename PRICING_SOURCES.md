# Official LLM API Pricing Sources

All token rates are expressed in USD per 1,000,000 (1M) tokens unless noted otherwise.

## OpenAI
checked 2026-12-16
- gpt-4.1 (Flagship): input $2.00 / output $8.00 per 1M tokens https://openai.com/api/pricing/
- gpt-4o (Mid-Tier): input $2.50 / output $10.00 per 1M tokens https://openai.com/api/pricing/
- gpt-4o-mini (Smallest): input $0.15 / output $0.60 per 1M tokens https://openai.com/api/pricing/
- Prompt caching: cached input read at 50% discount ($1.00/1M for gpt-4.1, $1.25/1M for gpt-4o, $0.075/1M for gpt-4o-mini); standard input write rate (1.0x) https://openai.com/api/pricing/ checked 2026-12-16
- Batch API: 50% discount on both input and output tokens for asynchronous 24-hour completion https://openai.com/api/pricing/ checked 2026-12-16

## Anthropic
checked 2026-12-16
- claude-opus-4-6 (Flagship): input $15.00 / output $75.00 per 1M tokens https://www.anthropic.com/pricing
- claude-sonnet-4-6 (Mid-Tier): input $3.00 / output $15.00 per 1M tokens https://www.anthropic.com/pricing
- claude-haiku-4-5 (Smallest): input $0.80 / output $4.00 per 1M tokens https://www.anthropic.com/pricing
- Prompt caching: write at 1.25x base input ($18.75/1M Opus, $3.75/1M Sonnet, $1.00/1M Haiku); read at 0.10x base input ($1.50/1M Opus, $0.30/1M Sonnet, $0.08/1M Haiku) https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching checked 2026-12-16
- Message Batches API: 50% discount on input and output tokens within 24 hours https://www.anthropic.com/pricing checked 2026-12-16

## Google (Gemini)
checked 2026-12-16
- gemini-2.5-pro (Flagship): input $1.25 / output $10.00 per 1M tokens (<=200k context tier) https://ai.google.dev/gemini-api/docs/pricing
- gemini-2.5-flash (Mid-Tier): input $0.15 / output $0.60 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
- gemini-2.5-flash-lite (Smallest): input $0.075 / output $0.30 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
- Context caching: 75% discount on cached input reads ($0.3125/1M Pro, $0.0375/1M Flash, $0.01875/1M Flash-Lite) https://ai.google.dev/gemini-api/docs/pricing checked 2026-12-16
- Batch API: 50% discount on standard token rates for async jobs https://ai.google.dev/gemini-api/docs/pricing checked 2026-12-16

## Mistral
checked 2026-12-16
- mistral-large-latest (Flagship): input $2.00 / output $6.00 per 1M tokens https://mistral.ai/products/la-plateforme#pricing
- mistral-medium-latest (Mid-Tier): input $0.40 / output $2.00 per 1M tokens https://mistral.ai/products/la-plateforme#pricing
- mistral-small-latest (Smallest): input $0.10 / output $0.30 per 1M tokens https://mistral.ai/products/la-plateforme#pricing
- Prompt caching: not natively discounted on standard La Plateforme pay-as-you-go endpoints (0% discount modeled) https://docs.mistral.ai/ checked 2026-12-16
- Batch inference: 50% discount on async batch jobs https://docs.mistral.ai/capabilities/batch/ checked 2026-12-16

## DeepSeek
checked 2026-12-16
- deepseek-reasoner (Flagship): input $0.55 / output $2.19 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
- deepseek-chat (Mid-Tier): input $0.27 / output $1.10 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
- deepseek-chat-lite (Smallest / Distill): input $0.14 / output $0.28 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
- Context caching: automatic prefix caching read at ~$0.07/1M (DeepSeek-Chat, ~74% off) and $0.14/1M (DeepSeek-Reasoner, ~75% off) https://api-docs.deepseek.com/guides/kv_cache checked 2026-12-16
- Batch / Off-peak: 50% discount during off-peak UTC window (16:30-00:30 UTC) https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-16

## Groq (Hosted Open-Weight Llama)
checked 2026-12-16
- llama-3.3-70b-versatile (Flagship Open-Weight): input $0.59 / output $0.79 per 1M tokens https://groq.com/pricing/
- llama-4-scout-17b-16e (Mid-Tier Open-Weight): input $0.11 / output $0.34 per 1M tokens https://groq.com/pricing/
- llama-3.1-8b-instant (Smallest Open-Weight): input $0.05 / output $0.08 per 1M tokens https://groq.com/pricing/
- Prompt caching: not offered as a discounted billing tier on Groq LPU inference (0% discount modeled) https://groq.com/pricing/ checked 2026-12-16
- Batch API: 25% discount on Groq Batch API endpoints https://console.groq.com/docs/batch checked 2026-12-16
