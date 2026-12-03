-- Apply after 0001_p0_security.sql, following a secured database backup.
-- The current application rejects plaintext GitHub tokens; keeping them in
-- users would leave exposed credentials at rest without providing access.
BEGIN;

UPDATE users
SET github_access_token = NULL,
    github_username = NULL,
    github_avatar_url = NULL,
    updated_at = NOW()
WHERE github_access_token IS NOT NULL
  AND github_access_token NOT LIKE 'enc:%';

-- These legacy BYOK columns are no longer read by the application. Users can
-- re-enter provider keys through the authenticated settings flow.
UPDATE users
SET byok_groq_key = NULL,
    byok_mistral_key = NULL,
    byok_nvidia_key = NULL,
    updated_at = NOW()
WHERE byok_groq_key IS NOT NULL
   OR byok_mistral_key IS NOT NULL
   OR byok_nvidia_key IS NOT NULL;

COMMIT;
