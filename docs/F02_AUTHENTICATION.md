# F02 — owner Google authentication

Date: 2 December 2026. Status: Complete. The owner accepted login and reported testing sign-out flows. The remaining checklist below is retained as the original verification plan, not a claim of additional agent-run manual tests. F03 now supplies shared database connections and explicit index migrations; see [F03](F03_DATABASE_FOUNDATIONS.md).

## Implemented behavior

- Better Auth 1.7.29 with the matching MongoDB adapter and Google provider. Only email/profile/openid scopes; no YouTube upload permission is requested.
- Standalone responsive sign-in and access-denied screens; pending/retry/error states; no public owner email or raw provider error display.
- Verified email must match `OWNER_EMAIL` exactly after trim/lowercase normalization. No alias folding or domain-wide access. Provider profile and user/session hooks deny unauthorized identities.
- First authorized persisted session bootstraps a UUID owner record in the unique `primary` slot. Later access requires the same Better Auth user ID, Google subject and verified email plus `enabled: true`. Changing env allowlist does not transfer or overwrite the bound owner.
- Workspace layout and every current private page enforce server-side session and owner checks. `/api/me` independently enforces the same checks and returns only nonsecret profile/default fields. Future API handlers must use the same guard; a layout is not API authorization.
- Cookie caching is disabled so revocation/disabled-owner changes are checked against the database. Sessions have a fixed seven-day expiry with no sliding refresh. Better Auth handles signed HttpOnly/SameSite=Lax cookies, secure cookies on HTTPS, state and PKCE.
- Application auth handler permits only Google sign-in/callback and sign-out. Password signup, user mutation, account linking, direct ID-token login, extra scope requests and arbitrary redirect targets are not exposed. POST requests require exact origin and JSON. Better Auth additionally validates OAuth state and trusted origins.
- Google account tokens are encrypted by Better Auth. Provider logging and Next.js incoming request logging are disabled to avoid logging credentials or callback query strings. Callback redirects strip raw error descriptions; auth responses and `/api/me` use no-store.
- Settings shows the authenticated Google identity read-only; sign-out is available from the workspace. Publishing account OAuth remains separate and deferred to F24.

## Local configuration

Ignored `.env.local` requires `OWNER_EMAIL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `MONGODB_URI`, and `MONGODB_DB_NAME`. The owner supplied Google and Atlas values; a random 32-byte Better Auth secret was generated locally without printing it. Never commit values, session cookies or storage-state files.

For the local setup, use:

```text
BETTER_AUTH_URL=http://localhost:3000
Authorized redirect URI=http://localhost:3000/api/auth/callback/google
```

Open the app at `http://localhost:3000/sign-in`, not `127.0.0.1`. Google client type is Web application. Its callback and owner test-user entry were checked in Google Cloud; Audience remains Testing. No additional JavaScript origin is required by this server-side redirect flow. Hosted deployment needs its own exact HTTPS origin/callback registration and environment configuration.

References: [Better Auth Google setup](https://better-auth.com/docs/authentication/google), [Next.js integration](https://better-auth.com/docs/integrations/next), [MongoDB adapter](https://better-auth.com/docs/adapters/mongo).

## Storage initialization

F02 requires a small amount of F03 groundwork: pooled MongoDB client reuse, auth indexes and owner bootstrap. Initialization is lazy, so builds do not connect to Atlas. Database failures deny access with a safe unavailable state.

Before auth use, await unique indexes on `user.email`, `session.token`, `account(providerId, accountId)`, `owners.slot`, `owners.authUserId`, and `owners(authProvider, authSubject)`. Index errors fail initialization; they are not merely logged. The pinned adapter creates its remaining auth indexes. Transactions use the Atlas client; F03 still must implement application repositories, versioned migrations, validators and full index verification.

## Verification on 2 December 2026

| Check | Result / scope |
| --- | --- |
| Build and typecheck | Passed |
| Unit tests | 7 passed: 2 existing timing tests plus 5 auth policy/bootstrap tests |
| Browser tests | 4 passed: protected-route redirects/API 401, responsive safe auth states, pending/retry behavior, media/unknown-route boundary |
| Authenticated shell tests | 2 intentionally skipped without an owner session; no test-only authentication bypass exists. F01 historical evidence is retained |
| Responsive rendering | 1440, 390 and 320px without horizontal overflow; screenshots under ignored `artifacts/f02/`; mobile sign-in visually inspected |
| Atlas | Live connection/ping and auth initialization passed using supplied configuration |
| Google initiation | HTTP 200; Google authorization URL has the exact callback, email/profile/openid scopes, state and S256 PKCE. No token values printed |
| Rejection smoke checks | Cross-origin sign-in 403; forged session `/api/me` 401; callback without state redirects to safe sign-in error |
| Live callback/session/sign-out | Pending owner account selection and consent; not claimed complete |

Routine browser tests run with fake credentials and an unreachable local test database. The provider request in the pending/error test is intercepted. No live provider or Atlas call occurs in this test suite. To rerun authorized shell tests later, use `PLAYWRIGHT_STORAGE_STATE` pointing to an ignored local Playwright storage-state file; never commit it or put tokens in docs.

## Live acceptance remaining

1. Owner selects Continue with Google at the local sign-in page and completes account selection/consent.
2. Confirm arrival at Projects, Settings read-only identity, reload persistence, and authorized `/api/me` without recording tokens or private identity in test artifacts.
3. Sign out; confirm private routes redirect and `/api/me` is 401. Sign in again to verify stable existing-owner binding.
4. Mark F02 complete after these checks and record evidence in the project tracker. Non-owner policy is covered by tests; a real second-account rejection test is optional only if an appropriate account is available.

No public deployment, social authorization or initial commit was performed by this feature.
