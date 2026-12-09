-- Apply only to the generated product's isolated database.
BEGIN;
CREATE TABLE host_users (id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE, password_salt text NOT NULL, password_hash text NOT NULL CHECK (password_hash ~ '^[0-9a-f]{128}$'), is_root boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true);
CREATE TABLE host_roles (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE host_user_roles (user_id text NOT NULL REFERENCES host_users(id), role_id text NOT NULL REFERENCES host_roles(id), PRIMARY KEY(user_id, role_id));
CREATE TABLE host_role_permissions (role_id text NOT NULL REFERENCES host_roles(id), permission text NOT NULL, PRIMARY KEY(role_id, permission));
CREATE TABLE host_sessions (token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'), user_id text NOT NULL REFERENCES host_users(id), expires_at timestamptz NOT NULL, revoked_at timestamptz);
COMMIT;
