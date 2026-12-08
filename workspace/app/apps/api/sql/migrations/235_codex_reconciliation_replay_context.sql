ALTER TABLE codex_reconciliation_runs
  ADD COLUMN prompt_text text,
  ADD COLUMN execute_requested boolean NOT NULL DEFAULT false;

ALTER TABLE codex_reconciliation_runs
  ADD CONSTRAINT codex_reconciliation_prompt_text_size
  CHECK (prompt_text IS NULL OR length(prompt_text) <= 20000);
