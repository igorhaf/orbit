CREATE TABLE prompt_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id, owner_id)
);

CREATE INDEX prompt_conversations_owner_updated ON prompt_conversations(owner_id, updated_at DESC);

CREATE TABLE prompt_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  status text NOT NULL CHECK (status IN ('running','success','error')),
  content text NOT NULL,
  model text,
  effort text,
  tools jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tools)='array'),
  provider_input_tokens integer CHECK (provider_input_tokens IS NULL OR provider_input_tokens>=0),
  provider_output_tokens integer CHECK (provider_output_tokens IS NULL OR provider_output_tokens>=0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  FOREIGN KEY (conversation_id, owner_id) REFERENCES prompt_conversations(id, owner_id) ON DELETE CASCADE
);

CREATE INDEX prompt_messages_conversation_created ON prompt_messages(conversation_id, created_at, id);
