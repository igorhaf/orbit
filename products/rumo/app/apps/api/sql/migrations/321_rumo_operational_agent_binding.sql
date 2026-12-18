-- Preserve the existing specializations (including protected nutrition and
-- finance message storage). Bind each conversation to its configured agent key.
ALTER TABLE prompt_conversations ADD COLUMN agent_key text;
UPDATE prompt_conversations SET agent_key=agent_id WHERE agent_key IS NULL;
ALTER TABLE prompt_conversations ALTER COLUMN agent_key SET NOT NULL;
ALTER TABLE prompt_conversations ALTER COLUMN agent_key SET DEFAULT 'general';
CREATE INDEX prompt_conversations_owner_agent_key_updated ON prompt_conversations(owner_id,agent_key,updated_at DESC);
