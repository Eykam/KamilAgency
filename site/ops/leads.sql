-- Apply once to the dedicated Kamil Agency website database.
CREATE TABLE IF NOT EXISTS ka_inquiries (
  id uuid PRIMARY KEY,
  received timestamptz NOT NULL DEFAULT now(),
  fingerprint text NOT NULL,
  origin jsonb NOT NULL,
  priority text NOT NULL,
  category text NOT NULL,
  payload text,
  attempts int NOT NULL DEFAULT 0,
  next_attempt timestamptz DEFAULT now(),
  sent timestamptz
);
CREATE INDEX IF NOT EXISTS ka_dedup ON ka_inquiries(fingerprint,received DESC);
CREATE INDEX IF NOT EXISTS ka_due ON ka_inquiries(next_attempt) WHERE payload IS NOT NULL;
CREATE TABLE IF NOT EXISTS ka_campaign_results (
  month date NOT NULL,
  source text NOT NULL,
  medium text NOT NULL,
  campaign text NOT NULL,
  spend numeric(12,2) NOT NULL,
  income numeric(12,2) NOT NULL,
  bound int NOT NULL,
  PRIMARY KEY(month,source,medium,campaign)
);
