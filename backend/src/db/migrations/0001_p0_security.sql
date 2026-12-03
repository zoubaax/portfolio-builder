-- Apply once to an existing database before deploying the P0 backend.
-- This migration deliberately does not copy keys from untrusted portfolio JSON.
BEGIN;
CREATE TABLE IF NOT EXISTS portfolio_chatbot_settings (
  portfolio_id text PRIMARY KEY REFERENCES portfolios(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  provider text NOT NULL,
  model text NOT NULL,
  encrypted_api_key text
);
CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS oauth_states_expiry_idx ON oauth_states(expires_at);

-- Remove credential-shaped properties recursively from legacy documents and
-- snapshots. Re-enter chatbot keys through the authenticated settings screen.
CREATE FUNCTION pg_temp.strip_portfolio_credentials(value jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE result jsonb;
BEGIN
  IF jsonb_typeof(value) = 'object' THEN
    SELECT coalesce(jsonb_object_agg(key, pg_temp.strip_portfolio_credentials(val)), '{}'::jsonb)
      INTO result FROM jsonb_each(value) AS entry(key, val)
      WHERE key !~* '^(api[_-]?key|.*access[_-]?token|personalAccessToken|byok.*key|.*secret|password|authorization|encryptedApiKey)$';
    RETURN result;
  ELSIF jsonb_typeof(value) = 'array' THEN
    SELECT coalesce(jsonb_agg(pg_temp.strip_portfolio_credentials(val) ORDER BY ord), '[]'::jsonb)
      INTO result FROM jsonb_array_elements(value) WITH ORDINALITY AS entry(val, ord);
    RETURN result;
  END IF;
  RETURN value;
END;
$$;
UPDATE portfolios SET schema_data = pg_temp.strip_portfolio_credentials(schema_data),
  chat_history = pg_temp.strip_portfolio_credentials(chat_history);
UPDATE portfolio_versions SET snapshot_data = pg_temp.strip_portfolio_credentials(snapshot_data);
COMMIT;
