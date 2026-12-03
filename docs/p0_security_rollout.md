# P0 security rollout

This change is limited to authentication, OAuth, and credential isolation. It does not change the builder's content-generation behavior.

## Before deployment

1. Back up the database using the existing secured backup process. Do not place credentials or backups in the repository.
2. Apply `backend/src/db/migrations/0001_p0_security.sql`, then `backend/src/db/migrations/0002_revoke_legacy_credentials.sql`, to the existing database after a secured backup. These are explicit SQL migrations, not Drizzle journal migrations. The first adds private chatbot settings and single-use OAuth states and removes credential-shaped properties from portfolio documents and version snapshots. The second clears unusable plaintext GitHub tokens and unused legacy BYOK columns; affected GitHub accounts must reconnect. Neither migration deletes portfolios or portfolio content. Review and apply them with the normal database deployment procedure.
3. Configure independent random `ENCRYPTION_SECRET_KEY` and `OAUTH_STATE_SECRET` values of at least 32 characters. Encryption uses SHA-256 key derivation plus AES-256-GCM. Do not reuse Clerk/admin keys. Retain an existing explicit encryption secret if it already protects valid records; changing it requires reconnecting those accounts.
4. Configure `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `BACKEND_URL`, `FRONTEND_URL`, Clerk backend credentials, and frontend `VITE_CLERK_PUBLISHABLE_KEY`. Set frontend `VITE_API_BASE_URL` to the backend origin without `/api/v1`, or leave it empty for same-origin production routing. The GitHub callback is `${BACKEND_URL}/api/v1/github/callback`. Production URLs must use HTTPS. Frontend and backend must be same-site for the HttpOnly, SameSite=Lax OAuth cookie; use the same-origin `/api` proxy when otherwise hosted on unrelated domains.
5. Deploy backend and frontend together. Old clients cannot use the new public chat contract or the authenticated POST OAuth initiation.

## Existing credentials

- Chatbot keys previously embedded in documents are intentionally not trusted or migrated automatically. The assistant is disabled until the owner saves settings through the new authenticated endpoint. Enter the key again there; blank preserves the existing key only for the same provider. Removal is explicit.
- Rotate/revoke any keys that may previously have reached model prompts, browser storage, public copies, logs, or backups. Database cleanup cannot revoke a third-party key or remove historical copies.
- Legacy plaintext GitHub tokens are cleared by `0002_revoke_legacy_credentials.sql`; affected accounts must reconnect. Tokens encrypted under the former fallback or a different encryption secret are rejected by the application. No plaintext compatibility fallback remains.
- Startup clears the legacy GitHub PAT/token browser entries and strips key-shaped properties from the cached draft. PAT entry is held in component memory only and cleared on close/success.
- Delete expired `oauth_states` rows periodically using the database's existing maintenance process. Consumed states are deleted atomically during the callback.

## Contracts and verification

- All protected routes require a verified Clerk session, including local development. Caller-supplied identity headers and guest fallbacks are no longer accepted.
- `POST /api/v1/github/authorize`: verified Clerk session, empty JSON body, returns an authorization URL and sets a browser-binding cookie. Callback requires signed, unexpired, unused state and the initiating browser cookie. Access tokens never go to the browser.
- `PUT /api/v1/portfolios/:id/chatbot-settings`: verified owner only; accepts enabled/provider/model and an optional write-only key or explicit removal. Responses expose only safe settings and key-presence status.
- `POST /api/v1/ai/portfolio-chat`: accepts only portfolioId, question, and user/assistant history. Resolves an enabled, published portfolio and its credentials server-side.
- `POST /api/v1/ai/portfolio-chat-preview`: same body; verified owner only; uses the last saved draft.
- Portfolio CRUD/version responses, browser persistence, exports, and builder context strip credential properties. Model context also excludes chatbot settings. Public responses include only the assistant enabled flag.

Run backend/frontend tests, backend type checking, both production builds, and frontend lint. Staging additionally needs real Clerk login, OAuth connection/callback/replay checks, provider chat, and credential save/remove with the deployed database. Unit tests mock external services and do not validate deployment credentials.
