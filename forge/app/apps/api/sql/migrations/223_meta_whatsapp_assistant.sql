INSERT INTO plugin_settings(plugin_id,enabled)
VALUES ('alexa-orbit',false),('meta-whatsapp-assistant',false)
ON CONFLICT(plugin_id) DO UPDATE SET enabled=false,updated_at=now();

INSERT INTO plugin_installations(plugin_id,installed)
VALUES ('alexa-orbit',false),('meta-whatsapp-assistant',false)
ON CONFLICT(plugin_id) DO UPDATE SET installed=false;

CREATE TABLE IF NOT EXISTS meta_whatsapp_configuration (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  encrypted_configuration text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS meta_whatsapp_inbox (
  message_id text PRIMARY KEY,
  sender_phone text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_id uuid NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  message_text text NOT NULL,
  received_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','processing','processed','failed')),
  attempts integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meta_whatsapp_inbox_pending_idx
  ON meta_whatsapp_inbox(received_at) WHERE state IN ('pending','processing');

CREATE TABLE IF NOT EXISTS meta_whatsapp_conversation (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sender_phone text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meta_whatsapp_conversation_recent_idx
  ON meta_whatsapp_conversation(sender_phone,user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS meta_whatsapp_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_phone text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_id uuid NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  reminder_text text NOT NULL,
  due_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sending','sent','failed')),
  message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS meta_whatsapp_reminders_pending_idx
  ON meta_whatsapp_reminders(due_at) WHERE state IN ('pending','sending');
