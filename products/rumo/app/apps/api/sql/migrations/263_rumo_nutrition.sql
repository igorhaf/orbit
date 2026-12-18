ALTER TABLE prompt_conversations ADD COLUMN agent_id text NOT NULL DEFAULT 'general' CHECK (agent_id IN ('general','nutrition'));
CREATE INDEX prompt_conversations_owner_agent_updated ON prompt_conversations(owner_id, agent_id, updated_at DESC);

CREATE TABLE rumo_nutrition_consents (
  owner_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now(),
  policy_version text NOT NULL,
  revoked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rumo_nutrition_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fact_key text NOT NULL CHECK (fact_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  source_kind text NOT NULL CHECK (source_kind IN ('user_declared','measured','calculated','ai_inference','external_science','goal','professional')),
  payload_ciphertext text NOT NULL,
  observed_at timestamptz,
  valid_until timestamptz,
  confidence numeric(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  revision integer NOT NULL CHECK (revision > 0),
  supersedes_id uuid,
  accepted_by_user boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, fact_key, revision),
  UNIQUE (id, owner_id),
  FOREIGN KEY (supersedes_id, owner_id) REFERENCES rumo_nutrition_knowledge(id, owner_id) ON DELETE CASCADE,
  CHECK (source_kind <> 'ai_inference' OR accepted_by_user)
);
CREATE INDEX rumo_nutrition_knowledge_owner_key_revision ON rumo_nutrition_knowledge(owner_id, fact_key, revision DESC);
CREATE INDEX rumo_nutrition_knowledge_owner_created ON rumo_nutrition_knowledge(owner_id, created_at DESC);

CREATE TABLE rumo_nutrition_meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  eaten_at timestamptz NOT NULL,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast','lunch','dinner','snack','other')),
  payload_ciphertext text NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN ('user_entered','food_database')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, owner_id)
);
CREATE INDEX rumo_nutrition_meals_owner_date ON rumo_nutrition_meals(owner_id, eaten_at DESC);

CREATE TABLE rumo_nutrition_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_key text NOT NULL CHECK (plan_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  revision integer NOT NULL CHECK (revision > 0),
  status text NOT NULL CHECK (status IN ('draft','active','needs_review','archived')),
  depends_on text[] NOT NULL DEFAULT '{}',
  payload_ciphertext text NOT NULL,
  rationale_ciphertext text,
  supersedes_id uuid,
  confirmed_by_user boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, plan_key, revision),
  UNIQUE (id, owner_id),
  FOREIGN KEY (supersedes_id, owner_id) REFERENCES rumo_nutrition_plans(id, owner_id) ON DELETE CASCADE,
  CHECK (status <> 'active' OR confirmed_by_user)
);
CREATE INDEX rumo_nutrition_plans_owner_created ON rumo_nutrition_plans(owner_id, created_at DESC);

CREATE TABLE rumo_nutrition_hydration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consumed_at timestamptz NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, owner_id)
);
CREATE INDEX rumo_nutrition_hydration_owner_date ON rumo_nutrition_hydration(owner_id, consumed_at DESC);

CREATE TABLE rumo_nutrition_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_key text NOT NULL CHECK (recipe_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  revision integer NOT NULL CHECK (revision > 0),
  status text NOT NULL CHECK (status IN ('active','archived')),
  payload_ciphertext text NOT NULL,
  supersedes_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, recipe_key, revision),
  UNIQUE (id, owner_id),
  FOREIGN KEY (supersedes_id, owner_id) REFERENCES rumo_nutrition_recipes(id, owner_id) ON DELETE CASCADE
);
CREATE INDEX rumo_nutrition_recipes_owner_created ON rumo_nutrition_recipes(owner_id, created_at DESC);

CREATE TABLE rumo_nutrition_shopping_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_key text NOT NULL CHECK (list_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  revision integer NOT NULL CHECK (revision > 0),
  status text NOT NULL CHECK (status IN ('active','archived')),
  payload_ciphertext text NOT NULL,
  supersedes_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, list_key, revision),
  UNIQUE (id, owner_id),
  FOREIGN KEY (supersedes_id, owner_id) REFERENCES rumo_nutrition_shopping_lists(id, owner_id) ON DELETE CASCADE
);
CREATE INDEX rumo_nutrition_shopping_owner_created ON rumo_nutrition_shopping_lists(owner_id, created_at DESC);

CREATE TABLE rumo_nutrition_intake_questions (
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fact_key text NOT NULL CHECK (fact_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  last_asked_at timestamptz NOT NULL,
  asked_count integer NOT NULL DEFAULT 1 CHECK (asked_count > 0),
  answered_at timestamptz,
  answered_revision integer,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id, fact_key)
);
