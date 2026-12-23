-- Prevent duplicate leads for the same submission ID.
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_submission_id
ON leads (submission_id);