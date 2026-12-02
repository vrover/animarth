# Animarth — V1 API design

Status: Implementation specification; routes are not implemented yet\
Date: 1 December 2026\
Related: [Database design](DB_DESIGN.md) · [System design](SYSTEM_DESIGN.md) · [PRD](PRD.md)

## 1. Boundary and workflow

Gemini provider integration uses Interactions API with structured output and stateless `store:false` calls initially. This is a server adapter detail; the browser calls the application planning routes below. MongoDB retains immutable revision context. The existing local `generateContent` script has not yet been migrated. Capture the actual model, provider identifier and usage; do not assume endpoint changes solve model availability errors.

Next.js route handlers run on Node.js. The browser sends small JSON commands, receives IDs, and polls jobs. Gemini, ElevenLabs, R2 and publishing credentials remain server-side. Remotion Player consumes validated composition data; Sandbox renders MP4s in background workflows.

```mermaid
sequenceDiagram
    actor Owner
    participant UI as Dashboard
    participant API as Next.js API
    participant DB as Atlas
    participant WF as Workflow
    Owner->>UI: Brief and source notes
    UI->>API: Create project
    API->>DB: Project + revision + command
    UI->>API: Plan current revision
    API->>DB: Queued job + command
    API-->>UI: 202 jobId
    API->>WF: Dispatch jobId
    WF->>DB: Validated storyboard revision
    UI->>API: Review/edit and approve storyboard
    UI->>API: Prepare preview
    WF->>DB: Per-scene audio + timed composition
    UI->>Owner: Remotion preview
    Owner->>UI: Approve export
    UI->>API: Create export
    WF->>DB: Validated MP4 asset + ready export
    UI->>API: Get download URL
    Owner->>UI: Confirm local copy or publish
    UI->>API: Clear media explicitly
```

Phase 1 delivers generation, editing, preview, exports, usage, and cleanup. Phase 2 adds social connections and publication; both are V1. No public developer API, API keys for customers, billing endpoints, realtime sockets, arbitrary code generation or unrestricted file upload in V1.

## 2. Protocol conventions

### Base path and authentication

Application base path is `/api`; shared schema version is 1. Do not add `/v1` inconsistently to existing planned routes. Breaking changes require an explicit versioning decision later. Better Auth owns `/api/auth/[...all]`; application handlers do not reimplement its session protocol.

Except OAuth callbacks and internal execution routes, all endpoints require a valid Better Auth session, the configured verified Google identity and an enabled owner record. Every resource lookup includes `ownerId` from the session. Foreign/unknown resource IDs return 404. Never accept owner ID, workflow ID, provider credentials or object keys from the browser as authority.

Use HTTPS in hosted environments, secure HttpOnly session cookies, exact trusted origins and same-origin mutation checks. JSON mutations require `Content-Type: application/json`; reject unexpected cross-origin requests. OAuth callbacks validate server-issued state and the bound owner session. Signed asset URLs are temporary bearer credentials: responses use `Cache-Control: private, no-store`, logs redact query strings, and the app uses an appropriate no-referrer policy.

### Request validation

IDs are UUID strings, timestamps RFC 3339 UTC, ranges half-open. JSON body cap 256 KiB. Reject unknown mutation fields and unsupported enum values. Whitelist model, voice, theme, layout and encoding options through the capabilities catalogue. Text/source/scene limits are defined in [DB design §2](DB_DESIGN.md#2-conventions-and-bounds).

Source URLs and manual publication links are saved as citations only. No automatic URL fetching or arbitrary upload URL is accepted. Model output has no authority to publish, buy credits, select arbitrary external assets or execute code.

### Success envelopes

```json
{
  "data": { "id": "<resource UUID>" },
  "meta": { "requestId": "<request UUID>", "schemaVersion": 1 }
}
```

Lists use `data: []` and `meta.nextCursor` (opaque string or null). Default limit 20, maximum 100. Cursor includes sort key and ID plus a filter signature, is signed by the server, and never overrides owner scoping. Projects order by `(lastActivityAt DESC, id DESC)`; immutable history by `(createdAt DESC, id DESC)`. Dashboard ordering may shift under updates; deduplicate IDs client-side.

Long-running commands return 202 with `Location: /api/jobs/{id}` and `Retry-After: 3`:

```json
{
  "data": {
    "jobId": "<job UUID>",
    "state": "queued",
    "links": { "job": "/api/jobs/<job UUID>" }
  },
  "meta": { "requestId": "<request UUID>", "schemaVersion": 1 }
}
```

Creation responses use 201 with resource Location. 200 means an immediate read/update or ready cached result. 204 is reserved for successful disconnect with no body. Better Auth responses and OAuth redirect responses use their own protocol.

### Idempotency

All application POST/PATCH/DELETE commands require `Idempotency-Key`, a client-generated UUID for the **user action**. Reuse it when retrying a lost HTTP response; generate a new one for a changed action. GET and provider OAuth callbacks do not use this header. Auth-library routes use Better Auth's own contract.

Scope is owner + method + normalized resource route + key. The server hashes canonical validated input and stores the response with DB effects atomically. Same key/body returns the original status and IDs with `Idempotency-Replayed: true`; changed body returns 409 `IDEMPOTENCY_CONFLICT`. Check replay after auth/ownership and syntax validation but before current-version preconditions, so a successfully committed edit still replays after the head advances.

A replayed 202 remains the original acceptance response; clients GET the job for current state. Stable snapshots never contain signed URLs or credentials. Even with a new key, active-input, export and publication uniqueness prevent ordinary duplicate work. Committed command records are retained in V1.

OAuth start replay reconstructs a URL from an unexpired authorization attempt; an expired/consumed attempt returns 409 `AUTH_ATTEMPT_EXPIRED`, requiring a new action/key. Disconnect returns the same accepted job or completed 204. These exceptions avoid caching secret-bearing URLs.

### Optimistic concurrency

Draft writes and generation commands carry `expectedRevisionId`; approval/render commands also carry the hash actually reviewed. Return 409 with the current revision ID/number on mismatch. Do not use modification timestamps as concurrency tokens. The server generates all revision numbers and hashes.

Commands that use media carry `expectedMediaEpoch`. The project lifecycle guard serializes media use against cleanup. Job inputs remain immutable after acceptance even if the owner later edits the draft. Listing/reading older revisions and exports remains permitted.

### Error envelope

```json
{
  "error": {
    "code": "REVISION_CONFLICT",
    "message": "The project changed. Reload the latest revision before saving.",
    "retryable": false,
    "details": { "currentRevisionId": "<UUID>", "currentRevisionNumber": 6 }
  },
  "meta": { "requestId": "<UUID>", "schemaVersion": 1 }
}
```

| HTTP | Code examples | Client action |
| --- | --- | --- |
| 400 | `INVALID_JSON`, `INVALID_CURSOR`, `IDEMPOTENCY_KEY_REQUIRED` | Correct request |
| 401 | `UNAUTHENTICATED` | Sign in |
| 403 | `OWNER_ACCESS_DENIED`, `ORIGIN_REJECTED` | Show access restriction |
| 404 | `NOT_FOUND` | Resource unavailable |
| 409 | `REVISION_CONFLICT`, `IDEMPOTENCY_CONFLICT`, `MEDIA_EPOCH_CONFLICT`, `MEDIA_CLOSING`, `APPROVAL_REQUIRED`, `JOB_STATE_CONFLICT`, `PUBLICATION_OUTCOME_UNKNOWN` | Reload/review; do not blindly retry |
| 410 | `MEDIA_CLEARED` | Regenerate media |
| 413 | `PAYLOAD_TOO_LARGE` | Reduce input |
| 422 | `VALIDATION_FAILED`, `UNSUPPORTED_LAYOUT`, `STALE_PREVIEW`, `DURATION_EXCEEDED`, `ALIGNMENT_UNRESOLVED`, `DESTINATION_NOT_SUPPORTED` | Fix indicated fields |
| 429 | `RATE_LIMITED` | Follow Retry-After |
| 503 | `DEPENDENCY_UNAVAILABLE`, `FEATURE_UNAVAILABLE` | Retry according to response |

Errors after a job was accepted appear on the job rather than changing the original 202. Job errors include `PROVIDER_QUOTA_EXCEEDED`, `PROVIDER_AUTH_FAILED`, `VOICE_UNAVAILABLE`, `PROVIDER_OUTCOME_UNKNOWN`, `RENDER_FAILED`, `MEDIA_MISSING`, `RECONNECT_REQUIRED`. `retryable` indicates whether a retry action is safe, not a promise of success or zero cost. Never return raw provider error bodies containing credentials.

## 3. Resource DTOs

These are response projections, not direct MongoDB documents. See the DB design for complete stored fields.

| DTO | Required content |
| --- | --- |
| `ProjectSummary` | id, title, currentRevisionId/number, mediaEpoch/state, derived displayStage, lastActivityAt, currentPreviewFresh, optional latest export/job summaries |
| `ProjectDetail` | Summary + current revision, bounded active jobs, latest matching composition/export summaries, publication summaries, cleanup blockers, availableActions |
| `Revision` | id, projectId, number, parentRevisionId, contentHash, content, provenance, createdAt; immutable |
| `Composition` | id, revisionId/hash, mediaEpoch, compositionHash, output/timing/brand/theme/build snapshots, sceneTimeline, validation, availability |
| `Job` | id, kind, state, stage, progress, attempt, nextAttemptAt, input resource references, safe error, outputs, createdAt/startedAt/completedAt, allowedActions |
| `Export` | id, revision/composition references, exportFingerprint, state, mediaAvailability, profile, actual duration, validation, selected cover frame, createdAt |
| `Connection` | id, platform, remoteAccountId, displayName, status, granted capabilities, expiry/reconnect indicators; no credentials |
| `Publication` | id, exportId, connection identity snapshot, approved metadata, state, processing status, confirmed post URL, safe error, allowedActions |

`availableActions` and `allowedActions` help the UI; they are not authorization tokens. Revalidate every action at execution time. Derived `mediaAvailability` is `available`, `pending`, `closing`, `cleared`, or `missing`.

## 4. Endpoint inventory

| Phase | Method / route | Purpose |
| --- | --- | --- |
| 1 | GET `/api/me` | Current owner and nonsecret defaults |
| 1 | GET `/api/capabilities` | Supported layouts/themes/models and operational limits |
| 1 | GET, POST `/api/projects` | List/create |
| 1 | GET, PATCH `/api/projects/:id` | Read/save draft |
| 1 | GET `/api/projects/:id/revisions` | Revision history and planner proposals |
| 1 | GET `/api/projects/:id/revisions/:revisionId` | Immutable revision |
| 1 | POST `/api/projects/:id/adopt-revision` | Explicitly adopt a proposal/history snapshot as a new revision |
| 1 | POST `/api/projects/:id/plan` | Generate full storyboard or one scene |
| 1 | POST `/api/projects/:id/approve-storyboard` | Record exact revision approval |
| 1 | POST `/api/projects/:id/prepare-preview` | Narration/timing/composition job |
| 1 | GET `/api/compositions/:id` | Preview data plus fresh read URLs |
| 1 | POST `/api/projects/:id/exports` | Approve composition and render |
| 1 | GET `/api/projects/:id/exports` | Export history |
| 1 | GET `/api/exports/:id` | Export status/validation |
| 1 | GET `/api/exports/:id/download` | Temporary download URL |
| 1 | GET `/api/projects/:id/jobs` | Job history |
| 1 | GET `/api/jobs/:id` | Poll status |
| 1 | POST `/api/jobs/:id/cancel` | Request safe cancellation |
| 1 | POST `/api/jobs/:id/retry` | Resume safe failed work |
| 1 | POST `/api/projects/:id/clear-media` | Confirm completion and queue cleanup |
| 1 | POST `/api/projects/:id/reopen-media` | Create next epoch after completed cleanup |
| 1 | GET `/api/usage` | Personal usage by metric |
| 2 | GET `/api/connections` | Connected accounts |
| 2 | POST `/api/connections/:platform/start` | OAuth authorization attempt |
| 2 | GET `/api/connections/:platform/callback` | OAuth completion |
| 2 | DELETE `/api/connections/:id` | Stop new use and disconnect safely |
| 2 | POST `/api/exports/:id/publications` | Review/approve selected destinations and publish |
| 2 | GET `/api/projects/:id/publications` | Per-destination history |
| 2 | GET `/api/publications/:id` | Poll processing and outcome |
| 2 | POST `/api/publications/:id/reconcile` | Resolve uncertain remote outcome |
| 2 | POST `/api/publications/:id/abandon` | Stop destination after safe resolution |

The details below define body fields; examples use symbolic UUID placeholders for readability. Authentication and mutation headers are assumed.

## 5. Owner and capability reads

`GET /api/me` returns owner ID, display name, verified email, UI locale `en`, `defaultVideoLanguage` (`hi-IN` for V1 new-project forms), time zone `Asia/Calcutta`, and selected defaults. It never returns provider keys.

`GET /api/capabilities` returns versioned layout descriptors/parameter JSON schemas, theme IDs, supported output profile, duration/scene/input limits, allowed planner choices, configured voice display metadata per language, supported video languages (`hi-IN`, `en-IN`), and flags for publishing/render availability. Reading it does not trigger billable provider requests. It must distinguish configured features from account-validated capabilities.

Initial defaults: 30–60 seconds with a 60-second export cap, 12 scenes maximum, and one active expensive generation job. George is the initial voice from the accepted sample. Model selection is explicit; do not silently change model/voice on a provider failure.

## 6. Projects and revisions

### Create

`POST /api/projects`:

```json
{
  "title": "फसल चक्र",
  "brief": {
    "topic": "फसल चक्र क्या है?",
    "audience": "खेती के बारे में सीखने वाले हिंदी दर्शक",
    "language": "hi-IN",
    "targetSeconds": 45
  },
  "sources": [{ "title": "Reviewed notes", "text": "...", "url": "https://example.org/reference" }]
}
```

`title`, audience, takeaway and sources are optional; topic is required. Omitted audience/takeaway become empty strings. Missing title uses a deterministic topic-derived placeholder, not an extra AI call. Server creates source IDs, snapshots default theme, starts epoch 1, and creates revision 1 with empty scenes. Drafts may have `voice:null`; narration requires a resolved language-specific voice.

Implemented draft subset (2 December 2026): POST/GET projects, GET/PATCH project, and GET revision summaries. PATCH currently requires a complete form replacement (`changes: {title, brief, sources}`); other content patches are not yet accepted. Project DTO currently includes id, title, language, currentRevisionId/number, lastActivityAt and content. PATCH returns `{project}`. History returns the latest 50 summaries; full snapshot browsing, pagination and adoption remain planned. List currently supports limit/cursor only. These limits do not imply the entire endpoint inventory is implemented.

### Read and save

`GET /api/projects?limit=20&cursor=...` returns summaries. Optional `mediaState=open|closing|cleared` filter. `GET /api/projects/:id` returns a bounded detail projection; histories use paginated endpoints.

`PATCH /api/projects/:id` accepts `{expectedRevisionId, changes}`. `changes` may include title, brief, sources, hooks, selectedHookId, scenes, theme, voice. Each present field is a **complete replacement**; nested merge semantics are not implicit. Arrays replace the array as a whole. Existing scene/source IDs must remain stable; server validates any new UUIDs. To remove an optional content field use its documented null value in `changes`, which the server translates to absence. Empty body/unknown fields are rejected.

The server validates the resulting full revision, computes its hash and inserts a new immutable snapshot. Returns 200 `{project, revision, invalidations}`. A semantic no-op returns the existing revision and `invalidations: []`.

Invalidations are descriptive: narration/settings/overrides invalidate affected audio and timeline; visual edits invalidate composition/export but allow audio reuse; source/context edits mark factual review required; caption display edits preserve valid audio intervals. Older media remains intact. Renaming creates a revision but does not rewrite old branded outputs.

Autosave defaults to a one-second debounce and serializes writes from one tab. Only advance the UI's expected revision after acknowledgement. On 409, retain unsaved text and offer reload/reapply; never auto-discard it.

### History and proposals

Revision listing returns summaries and whether a revision is current or a pending planner proposal. Detail returns the full snapshot. `POST /api/projects/:id/adopt-revision` body `{expectedRevisionId, sourceRevisionId}` creates a **new** current revision with the selected content. It does not rewind the counter, move media between epochs, or retain an approval for the newly created snapshot. Return 201 `{project, revision}`.

V1 does not expose permanent project deletion. `clear-media` is the supported storage cleanup action and preserves project history.

## 7. Planning and storyboard approval

### Plan

`POST /api/projects/:id/plan`:

```json
{
  "expectedRevisionId": "<UUID>",
  "scope": "all",
  "plannerModelId": "gemini-3.8-flash"
}
```

For one scene use `scope: "scene"` and `sceneId`; optional `instruction` <=1,000 characters may request a clearer explanation or new visual. It cannot bypass source bounds or choose executable assets. Model defaults to revision/application configuration and must be allowed by capabilities.

Return 202 job. Full planning proposes two hooks, supported theme and scenes; scene planning preserves every other scene and its IDs. Save provenance and validated output as a new revision. Auto-attach only if the source remains the current head; otherwise job output includes `{revisionId, attachedToHead:false}`. The old draft survives all provider failures.

### Approve storyboard

`POST /api/projects/:id/approve-storyboard` body:

```json
{
  "expectedRevisionId": "<UUID>",
  "revisionHash": "<SHA-256>",
  "reviewed": true,
  "acknowledgedReviewFlags": []
}
```

Checks current hash, nonempty valid scenes, references/layouts, and content review flags. Unresolved structural errors cannot be acknowledged away. Return 201 `{approvalId, revisionId, revisionHash}` or 200 for the same existing approval. Selecting or editing a hook first creates a revision; approval does not mutate content or automatically generate speech.

## 8. Preview preparation and access

`POST /api/projects/:id/prepare-preview` body `{expectedRevisionId, expectedMediaEpoch, storyboardApprovalId}`. Requires current approved revision and open epoch. Return 202 job, or 200 `{compositionId, reused:true}` when an identical valid retained composition already exists.

Workflow generates changed scene audio sequentially, reuses matching ready audio within the epoch, saves original/normalized alignment, builds captions and timeline, and inserts an immutable composition. It records scene-specific progress. Failed scenes leave prior successful audio available. A changed draft during execution does not change accepted input; output is labeled stale for the new head.

The timestamp service output must match the intended spoken text. Unresolved normalization/override mapping returns a reviewable job error; do not invent timestamps. Actual media duration determines scene frames. A composition over 60 seconds can be previewed with an export-blocking warning so the owner can shorten it.

`GET /api/compositions/:id` returns:

```json
{
  "data": {
    "composition": { "id": "<UUID>", "compositionHash": "<hash>", "sceneTimeline": [] },
    "freshForCurrentRevision": true,
    "mediaAvailability": "available",
    "assetAccess": [
      { "assetId": "<UUID>", "url": "<temporary HTTPS URL>", "expiresAt": "2026-12-01T12:10:00Z" }
    ]
  },
  "meta": { "requestId": "<UUID>", "schemaVersion": 1 }
}
```

Example omits other Composition fields for brevity. `assetAccess` resolves only audio/assets needed for that composition, not raw provider diagnostics. Default signed read lifetime 10 minutes. Player refreshes this GET before expiry or on an expired-media error and resumes at the same frame. Composition metadata remains readable after cleanup but access list is empty with `mediaAvailability: "cleared"`; no usable preview is implied. While closing, do not issue fresh links.

Read links authorize anyone holding them until expiry; R2 object deletion ends availability sooner. Signed write capabilities used by rendering are internal only. [R2 signed URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/).

## 9. Export and download

`POST /api/projects/:id/exports`:

```json
{
  "expectedRevisionId": "<UUID>",
  "expectedMediaEpoch": 1,
  "compositionId": "<UUID>",
  "compositionHash": "<hash>",
  "reviewed": true,
  "coverFrame": 75,
  "encodingProfileId": "portrait-h264-v1"
}
```

This explicit action records export approval and queues rendering atomically. Check composition belongs to the current revision/open epoch, all assets exist, cover frame is in bounds, validation passes and duration is within the configured cap. `reviewed: true` represents the user's explicit UI action; the server cannot prove the user watched every frame.

Return 202 `{jobId, exportId, state:"queued"}`. Identical ready export returns 200 `{exportId, reused:true}`; identical active export returns its existing job. Editing after acceptance is allowed; export remains tied to the reviewed composition. Ready state is set only after MP4 validation and verified R2 upload.

`GET /api/projects/:id/exports` lists immutable input summaries plus mutable readiness/availability. `GET /api/exports/:id` returns validation and current job. `GET /api/exports/:id/download` returns 200 `{url, expiresAt, filename, contentType, byteLength}` with a five-minute signed attachment URL. It does not proxy the MP4 through Next.js. Only ready, retained, open-epoch media is downloadable. Pending export returns 409 `EXPORT_NOT_READY`; closing returns 409; cleared returns 410; an unexpectedly missing object returns 409 `MEDIA_MISSING` and schedules safe reconciliation.

A download URL request is not evidence that a local usable copy was saved. Only the explicit cleanup confirmation records that assertion.

## 10. Jobs, retries and cancellation

`GET /api/jobs/:id` and project job history expose sanitized DTOs. Poll every three seconds while active, back off to ten seconds for long waits, and stop on terminal/user-action states. Resume on page focus. Execution never depends on polling; GET does not launch paid work or publication.

`POST /api/jobs/:id/cancel` body `{reason?: string}`. Queued jobs can cancel immediately; active jobs return 202 `cancel_requested`. Abort between safe stages, request Sandbox termination when supported, and reconcile any provider request already sent. Do not promise refunded provider usage. Successful jobs are a 200 no-op; uncertain published outcomes remain blocked pending reconciliation. Cleanup jobs cannot be cancelled once closing has begun in V1; retry/resume cleanup instead.

`POST /api/jobs/:id/retry` body `{acknowledgePossibleAdditionalUsage?: boolean}`. Safe known failures reuse input and successful results, increment the attempt and return 202 for the same job. No new metadata, revision, model or voice may be supplied on this route. Changed input needs a new command.

Retry rules:

- Up to three attempts for known transient failures with bounded exponential backoff/jitter and Retry-After. A provider rejection before work begins can be safe; ambiguous timeout after submission is not automatically safe.
- Unknown TTS outcome returns `needs_attention`; reconcile provider history where available. If unrecoverable, the owner may explicitly acknowledge possible duplicate usage before another request, and available included allowance must still be checked.
- A boolean acknowledging uncertainty does **not** authorize paid plans, purchases or overages. If included allowance or required access is insufficient, stop and explain.
- Planner schema repair has at most one corrective request and records its own usage.
- Unknown render outcomes first check Sandbox and reserved output objects.
- Unknown publication outcomes require the publication reconciliation route; this generic retry cannot bypass it.
- Cleanup retries resume its manifest/cursor; deleted objects count as success.

Transitions are guarded in DB transactions. A 409 includes the current state and allowed actions if a second tab retries/cancels concurrently.

## 11. Completion and media cleanup

`POST /api/projects/:id/clear-media`:

```json
{
  "expectedMediaEpoch": 1,
  "confirmation": {
    "basis": "local_copy_verified",
    "understandsRegenerationRequired": true,
    "manualPostUrls": []
  },
  "cancelActiveGeneration": false
}
```

`basis` is `local_copy_verified`, `manually_published`, or `selected_destinations_published`. The third requires publication IDs, all belonging to this project/epoch and confirmed published. The first two are owner assertions; an optional manual URL is not proof. Other unresolved publications in the epoch remain cleanup blockers regardless of the selected basis. Do not accept an empty published selection.

Return 202 cleanup job and blocker summaries. The acceptance transaction sets `closing`, records confirmation and blocks new media use. With `cancelActiveGeneration:false`, allow existing operations to drain safely; their late outputs become cleanup candidates rather than new available media. With true, request cancellation; still wait for confirmed termination. Publishing is never implicitly abandoned by this command.

While waiting, job progress exposes blocker types such as `active_generation`, `publication_processing`, `remote_outcome_unknown`, or `outstanding_write_capability`. No arbitrary elapsed timeout makes deletion safe. A failed destination must be resolved or explicitly abandoned, and all remote fetches/work must stop before deletion completes.

On success project becomes `cleared`; audio, alignments, covers and video are gone, while scripts, settings, jobs, usage and post URLs remain. A partial R2 deletion remains `closing` and is retryable.

`POST /api/projects/:id/reopen-media` body `{expectedMediaEpoch, expectedRevisionId}` is allowed only when cleared. It increments epoch and returns 200 `{mediaEpoch, mediaState:"open"}`. It neither generates media nor purchases credits. The owner then approves/prepares the current revision explicitly. Replaying the same reopen command must not increment twice.

## 12. Usage

`GET /api/usage?from=<UTC>&to=<UTC>&projectId=<optional UUID>` uses a half-open date range, default last 30 days, maximum 366 days. Return groups by provider/metric/unit with measured, estimated and unknown counts, optional estimated cost/currency/rate-version details, and retry/failure counts.

Do not combine tokens, characters, seconds and bytes into a fake credit balance. Show provider-reported consumption separately from raw input size and account-wide observations. Missing cost data is `unknown`, not free. The endpoint reads persisted usage; it does not make live provider calls on every dashboard refresh. No pricing plans, payments or quota administration in V1.

## 13. Social authorization — phase 2

`GET /api/connections` returns sanitized connections and capabilities. Account eligibility, scopes, OAuth app configuration and platform API versions must be verified during phase 2 implementation; the design does not claim those integrations already work.

`POST /api/connections/:platform/start` with platform `instagram|youtube` and body `{returnPath:"/settings/connections"}` returns 201 `{authorizationUrl, expiresAt}`. Return path must be a server-allowlisted relative path. Store one-time state, expiry and session binding; use PKCE where the provider supports it. Never accept a client-supplied token endpoint or redirect URI.

`GET /api/connections/:platform/callback` validates state, expiry, session, and provider response; atomically claims the state before exchanging the code. Store encrypted credentials and verified remote identity, then 303 redirect to the allowlisted app page with a safe result code. No tokens in URL query messages. Duplicate/expired callbacks do not repeat code exchange. A failed unknown exchange prompts a fresh connection attempt.

`DELETE /api/connections/:id` blocks new use immediately. Return 204 when no active dependency remains and credentials are cleared/revoked where supported. Otherwise 202 with a disconnection reconciliation job; do not break an uncertain upload or falsely mark it abandoned. Disconnect does not delete existing social posts or project exports. Signing into Animarth with Google does not grant YouTube upload authorization automatically.

## 14. Publication — phase 2

`POST /api/exports/:id/publications` is the explicit Publish action:

```json
{
  "expectedMediaEpoch": 1,
  "exportFingerprint": "<hash>",
  "reviewed": true,
  "destinations": [
    {
      "connectionId": "<UUID>",
      "platform": "youtube",
      "metadata": {
        "title": "फसल चक्र क्या है?",
        "description": "...",
        "tags": ["खेती"],
        "privacyStatus": "private",
        "madeForKids": false,
        "containsSyntheticMedia": true
      }
    },
    {
      "connectionId": "<UUID>",
      "platform": "instagram",
      "metadata": { "caption": "...", "shareToFeed": true }
    }
  ]
}
```

This is an illustrative payload, not a classification of all educational videos as not made for kids. The UI must ask for applicable audience/disclosure settings; no automatic inference from topic alone. YouTube visibility defaults to private in the form, but the owner explicitly reviews the selected value. Provider-required attribution and metadata validation must be applied before approval; do not alter approved text silently afterward.

One or two distinct connections are allowed, at most one per platform in V1. Validate all destinations before accepting the batch. In a transaction, create an approval, publication record and independent job per destination, plus one command response. Return 202 `{publications:[{publicationId, jobId, platform, state}]}`. If one destination is invalid, accept none. After acceptance, execution is independent: one success is not rolled back when another fails.

Each export/connection pair is unique. Matching repeated requests return existing state. A different payload for an active/uncertain/published record is rejected. For a safely failed record with no remote side effect, this route may record a new explicit approval and update metadata before resuming; preserve previous approval history. Same-payload safe retries can use its job retry route.

Instagram flow: create media container using a scoped retrievable MP4 URL, store container ID, poll processing, publish and confirm post ID/link. Keep R2 media retained until platform fetch/processing ends. Validate signed URL ingestion and TTL during integration.

YouTube flow: initiate resumable session, securely persist its URL, transfer/resume bytes, save video ID, poll processing and verify visibility. Never blindly create a fresh upload after a lost final response. [YouTube resumable protocol](https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol).

`GET /api/publications/:id` and project publication history expose progress, confirmed links, reconnect needs and allowed actions.

`POST /api/publications/:id/reconcile` body `{}` queues/reuses a status-check job, returning 202. It may query saved sessions/container/post IDs but **must not issue a fresh publish/upload**. When no API evidence can resolve the outcome, return `reconciliation_required` with instructions for owner inspection. A manual URL alone cannot prove an unknown upload never happened.

`POST /api/publications/:id/abandon` body `{acknowledgeRemotePostMayRemain:true}` records intent to stop further attempts. If external work is still uncertain, return 202 reconciliation pending; media remains protected. Only mark `abandoned` and release dependency once termination/nonexistence or completed remote state is established safely. A confirmed existing post is recorded as published with its link, not erased by abandonment. V1 does not provide remote post deletion.

## 15. Internal execution boundary

Workflow steps are server-only functions invoked through the selected SDK. Do not expose a browser endpoint accepting `state:"succeeded"`, arbitrary R2 keys, or provider callbacks without authentication.

Proposed internal maintenance route: `POST /api/internal/reconcile`, protected by a deployment scheduler secret/service identity, not the owner's browser cookie. It scans bounded batches of pending dispatches, stale leases, unknown operations and closing epochs, with a server lease preventing overlapping scans. It performs recovery within existing authorizations; it does not approve new content, spend beyond allowed included usage, or republish ambiguous outcomes.

If the deployed scheduler only supports another HTTP method, implement a protected adapter with equivalent authorization and no public cacheable side effects. Configure scheduling only after verifying the account's free limits. Workflow/Sandbox callbacks, if required by the chosen SDK, must verify signature, job/attempt/fence and expected resource identity. Prefer workflow polling over inventing a callback protocol.

## 16. End-to-end command sequence

1. Create project → revision A, epoch 1.
2. Plan A → job; poll until revision B appears as current/proposal.
3. Edit B → revision C; approve C and its returned hash.
4. Prepare preview C/epoch 1 → composition D; GET it for Remotion Player.
5. Explicitly approve/export D → export E; poll and download.
6. Phase 1: owner verifies a local copy or publishes manually. Phase 2: approve E for selected destinations and wait for each confirmed result.
7. Clear epoch 1 → cleanup waits for dependencies then marks cleared.
8. Later regeneration: reopen to epoch 2 → review/approve current revision → prepare/export again.

Do not automatically connect the next paid/provider stage merely because the previous job succeeded. Each owner-facing approval boundary remains visible.

## 17. Implementation and contract checks

- Implement runtime request/response schemas shared by routes and UI. Generate an OpenAPI 3.1 artifact from those schemas during API implementation; this Markdown is the current design contract, not a claim that handlers exist.
- Exercise validation, ownership, origin checks, missing idempotency key, exact replay and changed-body conflict.
- Verify autosave conflicts, stale preview rejection, and proposal adoption without losing a new draft.
- Check caption-only versus narration edits and preview/export parity.
- Test expired media URL refresh, cleared downloads, and unexpected missing objects.
- Test unknown TTS outcome, partial publication success, reconnect, cancellation and cleanup races.
- Test provider failures without changing approved model/voice or purchasing credits.
- Assert no secrets/signed URLs enter general logs, public DTOs, planner inputs or immutable snapshots.

These checks follow the implementation. No hosted DB/API or publishing routes were deployed as part of this design task.

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

Creation requires `brief.language` with either supported locale; the form submits Hindi explicitly by default. Store `project.language`, copy it to revision 1, and resolve language-specific voice defaults. Return language in project summaries/details. Unsupported creation values return 422 validation errors.

For complete brief replacements, accept the same language but reject a changed value with HTTP 422, code `PROJECT_LANGUAGE_IMMUTABLE`, field `brief.language`, and message: "Language cannot be changed after creating the project. Create a new project to use another language." Reject before revisions or jobs are created. Validate matching voice language. Planner instructions cannot override language; reject mismatched results before persistence. Enforce the same invariant during adoption, scene regeneration, and media regeneration.
