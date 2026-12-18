-- Run once in the Neon SQL Editor for TokenTrim
CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  lines_json JSONB NOT NULL,
  summary_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  monthly_spend_usd NUMERIC(14, 2) NOT NULL,
  monthly_savings_usd NUMERIC(14, 2) NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('enterprise_call', 'report_email', 'price_alert')),
  note TEXT NOT NULL DEFAULT '',
  scenario_id TEXT REFERENCES scenarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads (created_at DESC);