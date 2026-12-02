# Animarth — V1 System Design

Status: Proposed architecture for implementation\
Date: 1 December 2026\
Product requirements: [PRD](PRD.md)

Detailed contracts: [Database design](DB_DESIGN.md) · [API design](API_DESIGN.md). These refine the high-level collection and endpoint summaries below. The owner accepted the first local sample on 1 December 2026. It used Gemini 3.5 Flash after two 3.8 service errors, George narration, and a verified 42.13-second Remotion export. The configured planner remains selectable; hosted execution is not yet validated.

## 1. Architecture decisions

Planner interface update: the owner selected **Gemini Interactions API** for the application. Use schema-constrained JSON with initially stateless `store:false` calls; MongoDB retains canonical context/revisions. Vercel Workflows still orchestrates all stages. The local prototype's `generateContent` integration remains until a tested adapter migration. Interactions API choice is separate from the configurable model ID. Record the provider interaction/request identifier when returned, without making provider-retained conversation state a dependency.

Confirmed video typography is Inter for English video text and Noto Sans Devanagari for Hindi video text/captions. Application typography is not yet selected. Product branding/navigation are general-purpose, not agricultural; video themes remain independently configurable.

Build a private, single-owner app for Hindi or English motion-graphics explainers with male narration. Deliver generation first and Instagram/YouTube publishing second, both within V1. Owner approvals precede narration, export, and publication. Temporary media is cleared after publication or confirmation of a usable local copy.

| Component | Decision | Status |
| --- | --- | --- |
| UI | React through Next.js | Selected |
| Language | TypeScript for app, workflows, and compositions | Selected |
| Server | Next.js route handlers using Node.js | Selected stack, proposed organization |
| Hosting | Vercel | Selected |
| Database | MongoDB Atlas | Selected, verify chosen tier and region |
| Media | Private Cloudflare R2 | Selected |
| Planner | Gemini, initially `gemini-3.8-flash` | Updated recommendation following owner preference, verify account access |
| Narration | ElevenLabs, initially `eleven_multilingual_v2` | George accepted for first sample; initial configurable app voice |
| Preview | Remotion Player in browser | Proposed implementation |
| Rendering | Remotion in Vercel Sandbox | Requires deployment proof |
| Durable jobs | Vercel Workflows with Workflow SDK, initially on Hobby | Selected, verify deployment and consumption |
| Authentication | Better Auth with MongoDB adapter, Google sign-in, and owner allowlist | Selected |
| Output | H.264/AAC MP4, 1080 × 1920, 30 fps | Selected, validate per destination |

Use one repository with application, shared schemas, Remotion components, and workflows. API handlers validate commands and dispatch jobs. Durable workflows handle waits/retries and Sandbox executes rendering.

Vercel documents resumable workflow steps, and Remotion documents Sandbox rendering. Validate this path in the owner's account before implementation depends on it. [Vercel Workflows](https://vercel.com/docs/workflows) · [Remotion on Vercel](https://www.remotion.dev/docs/vercel)

## 2. Architecture diagram

```mermaid
flowchart TD
    Owner[Owner browser] --> App[Next.js dashboard and Remotion Player]
    App --> API[Next.js Node.js API]
    API --> DB[(MongoDB)]
    API --> Runner[Vercel Workflows]
    Runner --> DB
    Runner --> Gemini[Gemini planning]
    Runner --> Voice[ElevenLabs narration]
    Runner --> Sandbox[Vercel Sandbox with Remotion]
    Runner --> R2[(Private R2 media)]
    Sandbox --> R2
    App -->|Signed media access| R2
    Runner --> IG[Instagram publishing]
    Runner --> YT[YouTube upload]
    IG -->|Fetch scoped video URL| R2
    Runner --> Cleanup[Cleanup workflow]
    Cleanup --> R2
```

Voice results pass through a server step before storage. Credentials remain server-side. Instagram receives temporary read access to the approved video.

- Browser edits, previews, polls progress, and requests explicit actions.
- API enforces owner identity, validates revisions, records commands, and dispatches jobs.
- MongoDB owns project state, approvals, operations, and remote identifiers.
- Workflow runtime persists scheduling and step execution. Run IDs link to application jobs.
- Sandbox runs trusted renderer code and bounded binary processing with scoped asset access.
- R2 retains audio, exports, and cover frames until cleanup.

Pass IDs in workflow payloads and load data inside steps. Keep binary media, credentials, and full source notes out of durable workflow logs.

## 3. Repository and configuration

```text
src/
  app/                       Pages and API routes
  components/                Dashboard, editor, preview
  config/
    brand.ts                 Name, tagline, logos, site URL
    generation.ts            Models, voice, output profile, limits
  domain/
    projects/                Revisions and approvals
    scenes/                  Shared schemas
    jobs/                    States and idempotency
    publishing/              Destination rules
  server/
    auth/                    Owner session checks
    db/                      MongoDB client, collections, indexes
    providers/               Gemini and ElevenLabs
    storage/                 R2 operations
    publishing/              Instagram and YouTube
  workflows/                 Planning, narration, render, publish, cleanup
  video/
    composition/             Master composition and timeline
    layouts/                 Versioned registry and components
    themes/                  Theme tokens
    primitives/              Text, captions, arrows, cards, transitions
    fonts/                   Hindi fonts and license notices
  shared/                    Serializable types and validation
scripts/                     Local render and verification
docs/
  PRD.md
  SYSTEM_DESIGN.md
```

Centralize Animarth branding in one typed configuration. Use neutral IDs in collections and object keys. Snapshot branding in approved compositions. A later rename updates current UI on deployment while saved compositions keep their approved appearance.

Configure model/voice IDs, output profile, retries, and concurrency. Store effective values with generated revisions. Pin dependencies and compatible Remotion Player/renderer versions after validation.

## 4. Data model

Better Auth manages its own user, session, account, and verification collections through its MongoDB adapter. The application owner record references the Better Auth user ID and stores application preferences and authorization. Keep publishing connections separate from Better Auth sign-in accounts so granting YouTube upload access has its own scope and token lifecycle. Share the managed MongoDB client where supported and verify required auth indexes before accepting sign-ins. Mount the library handler at `/api/auth/[...all]` and enforce the owner allowlist during sign-in and on every application request. [MongoDB adapter](https://better-auth.com/docs/adapters/mongo) · [Next.js integration](https://better-auth.com/docs/integrations/next)

Use MongoDB transactions for local multi-document transitions. Verify deployment support. External API calls and R2 writes occur outside transactions and use persisted operation records for recovery. [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)

All owner-controlled records carry owner ID. Persist UTC timestamps and display Asia/Calcutta dates.

| Collection | Main fields |
| --- | --- |
| owners | ID, verified auth issuer/subject, allowed email, preferences |
| projects | ID, owner, title, current revision ID/number, media epoch, lifecycle state, active job references |
| revisions | Project, revision number, schema version, brief, sources, hooks, selected hook, scenes, theme, voice config, planner provenance |
| compositions | Revision, epoch, audio asset IDs, captions, frame timeline, output profile, branding, renderer build ID, content hash |
| approvals | Project, kind, target ID/hash, owner, time, destination settings snapshot |
| jobs | Project, kind, input hash, idempotency key, state/stage, attempt, run ID, fence, progress, cancel flag, errors, outputs, dispatch state |
| operations | Job, stage, operation key, provider, request hash, state, remote IDs, object key, timestamps |
| assets | Project, epoch, kind, key, hash, bytes, MIME type, duration, source fingerprint, status, generating job |
| exports | Composition/hash, renderer build, encoding profile, job, asset, validation result, state |
| connections | Owner, platform, remote account/channel ID, encrypted credentials, scopes, expiry, state |
| publications | Export, connection, approved metadata, state, remote session/container/post IDs, progress, URL, reconciliation details |
| usageEvents | Operation, provider, quantity, unit, measured/estimated flag, estimated cost, rate version |
| ownerExecution | Owner, active generation job, lease expiry, fencing counter |

Embed sources/scenes in immutable revisions for the personal workload. Keep media bytes in R2. Bound input and scene sizes below MongoDB document limits.

### Indexes

- Unique project/revision number.
- Unique owner/job kind/idempotency key. Different payloads with the same key return conflict.
- Unique job/stage/operation key.
- Unique owner/platform/remote account.
- Unique export/connection publication. V1 retries use the existing record.
- Unique R2 object key and operation/usage-event key.
- Lookup indexes for owner projects by update time, jobs by state/next attempt, and assets by project/epoch/status.

Asset records survive until deletion is confirmed. Expire only safely disposable auth and reconciliation records.

## 5. Extensible scene contracts

Use shared schemas for editor data, Gemini structured responses, and renderer inputs. Application validation checks references and semantic bounds after parsing structured output. [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)

Example scene:

```json
{
  "sceneId": "scene_02",
  "layout": { "id": "steps", "version": 1 },
  "narration": "पहले अपनी फसल और स्थान की जानकारी लिखें।",
  "spokenOverrides": [],
  "onScreenText": "फसल और स्थान",
  "visualDescription": "Reveal two labeled cards in order",
  "params": {
    "items": [
      { "id": "crop", "label": "फसल" },
      { "id": "location", "label": "स्थान" }
    ]
  },
  "animationCues": [
    { "elementId": "crop", "anchor": { "type": "fraction", "value": 0.1 } },
    { "elementId": "location", "anchor": { "type": "fraction", "value": 0.5 } }
  ],
  "sourceRefs": [],
  "reviewFlags": []
}
```

Each registry entry provides ID/version, component, parameter schema, defaults, planner description, and supported cues. Build Gemini's layout catalogue from the registry. Generic editor controls support common schema types. Specialized parameters require matching editor controls.

Theme tokens control colour, typography, spacing, and emphasis. Version themes and layouts. Reuse Hindi text, captions, arrows, and transitions.

Only trusted components execute. Generated scene data cannot introduce code, arbitrary HTML, external URLs/imports, or network calls. Media IDs must resolve to project-owned assets or bundled resources.

Keep historical layout implementations or explicit migrations. Save renderer build IDs and retain deployable bundles or reproducible source/dependency locks for supported projects. Renderer infrastructure assets have separate retention from project media.

### Timing and captions

Planning cues use scene fractions or text-span anchors. After narration, resolve them to integer frames. Validate references and bounds. Fall back to a scene fraction with a review flag when alignment cannot resolve an anchor reliably.

Selected output is 30 fps. Scene length is `ceil(audioDurationSeconds * fps)` plus explicit padding. Persist frame offsets and padding. Begin with sequential scenes and visual fades without overlapping narration. Avoid wall-clock values and uncontrolled randomness.

ElevenLabs' timestamp endpoint supplies audio and alignment. Store raw and normalized alignment provenance. Preserve Unicode grapheme boundaries when grouping Hindi captions. Spoken overrides map written spans to spoken spans, then map generated audio intervals back to intended displayed text. Flag ambiguous mappings for review. Caption-only edits retain intervals; narration edits rebuild them. [ElevenLabs timing](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)

Bundle identical fonts for browser and Sandbox. Wait for font/audio metadata loading. Test conjuncts, crop names, places, numbers, units, and mixed-language phrases.

## 6. Revisions, approvals, and cache reuse

Autosave creates an immutable revision and advances the project pointer conditionally against the previous revision number. Conflicting tabs receive 409 and a reload/merge choice. Generation based on a superseded revision remains a proposal and cannot overwrite later edits automatically.

Approvals target immutable hashes:

1. Storyboard revision before narration.
2. Ready composition after preview, before export.
3. Export and exact account/metadata settings before publication.

Clearly label the version in each operation. Editing a draft leaves approved operation inputs stable.

Cleanup closes a project media epoch. Regeneration increments the epoch, preventing late deletion from removing new assets.

Reuse within an epoch by fingerprint:

- Audio includes spoken text, override mapping, voice/model/settings, and output profile.
- Composition includes revision, audio, captions, frame timeline, layouts/themes, branding, and renderer build.
- Export includes composition hash, build, and encoding profile.

Reuse requires ready, retained assets. Cleared projects need media regeneration.

## 7. Durable jobs and recovery

### Selected execution backend

Vercel Workflows with Workflow SDK executes durable steps and manages retries and waits. MongoDB Atlas stores application job records, approvals, operation state, and output references. Vercel Sandbox executes Remotion rendering.

Start on the Vercel Hobby plan and measure consumption during the first end-to-end prototype. As checked on 1 December 2026, Hobby includes 50,000 Workflow events and 1 GB of Workflow data written per month. Function execution, queue operations, and Sandbox rendering have separate allowances. Check current limits during deployment and record actual consumption before considering a paid plan. Keep workflow payloads small by passing IDs. [Workflow pricing](https://vercel.com/docs/workflows/pricing)

### Workflow structure

Separate workflows handle planning, preview preparation, rendering, publication per destination, and cleanup. Human approvals separate workflows. Work survives browser closure.

For personal use, serialize expensive generation workflows through an owner lease and narrate scenes sequentially initially. Publishing can run independently while project lifecycle checks protect media.

### Dispatch protocol

1. Validate owner, command, expected revision, and idempotency key.
2. Transactionally insert queued job with pending dispatch state while checking project lifecycle.
3. Start workflow using stable job ID and save run ID.
4. Workflow conditionally claims job with a fencing token. Duplicate deliveries use existing state.
5. Protected reconciliation schedule scans pending dispatches and stale jobs. Dashboard refresh can also request reconciliation. Frequency follows account limits.

Pending dispatch records close the database/workflow launch gap. MongoDB tracks app state and Workflow SDK checkpoints execution.

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> running
    running --> waiting
    waiting --> running
    running --> succeeded
    running --> retryable_failed
    retryable_failed --> queued
    running --> needs_attention
    queued --> cancelled
    running --> cancel_requested
    cancel_requested --> cancelled
```

Waiting covers processing/backoff. Needs-attention covers invalid credentials, uncertain outcomes, invalid output, or exhausted retries.

### Retry and cancellation

- Bounded exponential backoff with jitter, honoring Retry-After.
- Proposed default of three transient attempts. Schema repair gets one additional planning attempt.
- Persist operation intent before external calls and remote IDs immediately upon receipt.
- Replay reuses known successful outputs.
- Lost TTS responses may create unknown provider usage. Retrying may incur another charge; record uncertainty.
- Cancel between stages/scene calls. Stop Sandbox when supported, then reconcile termination.
- Cancellation after a possibly successful post requires reconciliation. Remote deletion is a separate owner action.
- Lease expiry alone does not prove remote work stopped. Reconcile before replacement or cleanup.
- Fences reject stale commits. Unique attempt object keys isolate late outputs.

## 8. Planning and preview execution

### Planning workflow

1. Load source revision and layout catalogue.
2. Request script, hooks, theme, and scenes in the selected video language from Gemini.
3. Validate fields, scene order, source references, layout parameters, and bounds.
4. Confirm referenced source ranges exist and flag claims needing factual review.
5. Save model, prompt/schema version, usage, and result.
6. Attach only if expected revision still matches; otherwise present a proposal.

### Preview preparation

1. Check storyboard approval and open media epoch.
2. Reuse matching retained audio or generate changed scenes.
3. Reserve asset records and object keys before writes.
4. Upload audio and verify size and metadata before marking ready.
5. Build captions, scene durations, and cues.
6. Preflight total duration, missing assets, text bounds, and layout support.
7. Save immutable ready composition.

Remotion Player plays composition data and audio in the browser. Routine preview does not require an MP4 render. If rendered preview is added, it follows the export asset lifecycle.

Issue signed URLs when reading assets and refresh expired links. Store asset IDs in snapshots. Configure R2 CORS for approved app origins. [R2 signed access](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

## 9. Export rendering

```mermaid
sequenceDiagram
    participant U as Owner
    participant A as API
    participant D as MongoDB
    participant W as Workflow
    participant S as Sandbox
    participant R as R2
    U->>A: Approve composition and export
    A->>D: Create idempotent render job
    A->>W: Dispatch job ID
    A-->>U: Accepted with job ID
    W->>D: Claim and protect epoch
    W->>S: Start pinned renderer build
    S->>R: Fetch audio
    S->>S: Render and validate MP4
    S->>R: Upload attempt output
    W->>S: Reconcile completion
    W->>R: Verify output object
    W->>D: Commit ready export
    U->>A: Request download
    A-->>U: Short-lived URL
```

Use approved build, fonts, and composition. Download input audio before rendering so URL expiry cannot interrupt frame generation. Give Sandbox scoped media access and output upload capability.

Render to a unique attempt key. Validate container/codecs, resolution, duration, audio presence, and decodability. Commit only with current fence and verified object. Stale outputs become cleanup candidates.

Prototype supported Remotion Sandbox start/poll and detached execution. Upload before termination. Check for a valid stored output before restarting a failed attempt. [Remotion on Vercel](https://www.remotion.dev/docs/vercel)

## 10. Publishing within V1

### Connections and review

App authentication and social authorization are separate. Use OAuth state, PKCE where supported, exact redirects, and server-side exchange. Encrypt tokens with key version and expiry. Serialize refresh. Disconnect revokes where supported and blocks new jobs.

Owner reviews export, destination accounts, metadata, and platform settings. Explicit Publish creates separate approved payloads and publication records. Metadata changes require new approval before a retry sends altered data.

### Instagram

- Verify professional account eligibility and login/access configuration.
- Expose the approved MP4 through a scoped externally retrievable URL; test signed R2 ingestion.
- Set expiry to cover processing plus margin within R2 limits and retain the object.
- Save container ID, poll readiness, publish, and store post ID/link.
- Reconcile expired URLs and ambiguous responses against saved IDs before retry.

Verify permissions, app mode, access review, and API version in the owner's account. Meta documents professional-account publishing and externally accessible media fetching. [Meta publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing)

### YouTube

- Request upload authorization and any additional scope required for status reconciliation.
- Save approved title, description, privacy, audience, and applicable synthetic-content settings.
- Initiate resumable upload and securely save session URL before transfer.
- Transfer R2 bytes through a resumable worker; use bounded Sandbox execution for long transfers.
- Resume existing session after interruptions and persist video ID immediately.
- Poll processing and verify final status against approved visibility.

YouTube documents resumable transfer and progress recovery. [YouTube resumable uploads](https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol)

### Partial failure

Each destination tracks queued, uploading, processing, published, reconnect-required, failed, abandoned, or reconciliation-required. Success on one platform survives retries on another.

Local uniqueness and saved sessions prevent routine duplicates. Platforms may lack universal idempotency guarantees. If success cannot be established after a lost response, retain media and request owner inspection before issuing a fresh publication.

Recheck connection and export availability before upload. Post IDs and links survive media cleanup.

## 11. Media cleanup

```text
projects/{projectId}/epochs/{epoch}/audio/{assetId}.mp3
projects/{projectId}/epochs/{epoch}/exports/{jobId}/{attemptId}.mp4
projects/{projectId}/epochs/{epoch}/covers/{assetId}.png
disposable/{jobId}/{attemptId}/...
```

Scope cached media to project epoch so cleanup cannot remove another project's assets.

1. Owner confirms usable local copy or all selected publications, explicitly abandoning failed destinations where appropriate.
2. Transaction checks unresolved jobs/publications and changes epoch to closing. Job creation and final asset commits check and touch the same project lifecycle record as a serialization point.
3. Active work records cleanup requested and delays deletion. Reconcile uncertain external work first.
4. Block new consumers and create a deletion manifest from assets and attempt keys.
5. Delete with safe retries. Missing objects count as successful deletion.
6. Mark deleted assets after confirmation. Clear the epoch only when manifest and residual prefix scan are empty.
7. Retain revisions, settings, post links, and usage. Remove obsolete signed URLs and credential-bearing session details.
8. Regeneration starts a new epoch.

Outstanding signed write capabilities must expire or be invalidated after workers terminate and before final verification. Reconciliation catches late orphan writes. Deletion uses verified keys and prefixes.

Lifecycle rules expire dedicated disposable intermediates. Active draft/publication media uses application-driven state. Renderer bundles/fonts are retained separately. [R2 lifecycle](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)

## 12. API surface

Require owner authorization except protected execution endpoints and OAuth callbacks with validated state. Commands validate JSON, expected revision, and idempotency key. Asynchronous work returns 202 with job IDs.

| Method and route | Purpose |
| --- | --- |
| GET /api/projects | Owner summaries |
| POST /api/projects | Create project and initial revision |
| GET /api/projects/:id | Revision, jobs, exports, publications |
| PATCH /api/projects/:id | Save against expected revision or 409 |
| POST /api/projects/:id/plan | Plan revision or selected scene |
| POST /api/projects/:id/approve-storyboard | Approve revision hash |
| POST /api/projects/:id/prepare-preview | Prepare narration/composition |
| GET /api/compositions/:id | Data and temporary media access |
| POST /api/projects/:id/exports | Approve composition and render |
| GET /api/jobs/:id | Status, errors, outputs |
| POST /api/jobs/:id/cancel | Request cancellation |
| POST /api/jobs/:id/retry | Resume recoverable operation |
| GET /api/exports/:id/download | Signed URL or media-cleared result |
| GET /api/connections | Sanitized account states |
| POST /api/connections/:platform/start | Begin authorization |
| GET /api/connections/:platform/callback | Validate OAuth result |
| DELETE /api/connections/:id | Disconnect |
| POST /api/exports/:id/publications | Approve destinations and publish |
| POST /api/publications/:id/reconcile | Resolve uncertain remote state |
| POST /api/publications/:id/abandon | Abandon when remote state is safe |
| POST /api/projects/:id/clear-media | Confirm epoch cleanup |
| GET /api/usage | Actual and estimated consumption |

Errors include code, message, retryable flag, and request ID. Distinguish invalid input, revision conflict, quota, authentication, missing media, and uncertain outcomes.

Poll active jobs approximately every three seconds with idle backoff. Execution and reconciliation do not depend on polling.

## 13. Security and operations

- Owner allowlist and verified provider subject.
- Secure HTTP-only sessions, CSRF protection, origin validation.
- Ownership checks on every project/media operation.
- Server secrets for API keys; authenticated encryption for social tokens.
- Redact tokens and signed URLs from logs.
- Treat source notes/model output as data without tool or publication authority.
- Input bounds, bounded retries, operational concurrency limits.
- Reuse MongoDB connections and align regions where practical.
- Separate development/production data namespaces and OAuth redirects.
- Pin tested dependencies and preserve historical renderer compatibility.

Configuration covers brand, owner auth, MongoDB URI, R2 endpoint/bucket/keys, Gemini key/model, ElevenLabs key/model/voice, workflow/Sandbox access, encryption key, and social OAuth settings. Committed examples use placeholders.

## 14. Observability

Start with free service allowances. Before a paid plan, credit purchase, or expected billable overage, explain the requirement and obtain the owner's approval. Check account-level usage before provider tests; published free allowances alone do not establish remaining account capacity.

Correlate project, revision, job, operation, attempt, workflow, and sandbox IDs. Record durations, sanitized errors, tokens/characters, render duration, transferred bytes, and cleanup outcomes.

Distinguish measured, estimated, and unknown usage. Persist rate version for estimates. Monitor cost per accepted video, regeneration frequency, failed renders, publication retries, and retained storage.

Benchmark the PRD's proposed planning-under-one-minute and preview-under-five-minutes targets. Establish render latency from representative Hindi scenes.

## 15. Implementation milestones

### Phase 1A — verify media execution

Use the owner-approved sample **फसल चक्र क्या है?** and a short reviewed source passage. Local credentials are supplied through the ignored root `.env.local`; `.env.example` contains placeholders. Only Gemini and ElevenLabs credentials are needed for the first local media test. Atlas, R2, Vercel, and Google sign-in credentials are introduced with their respective implementation stages.

1. Check model access and five Hindi drafts.
2. Audition male voices and test pronunciation/alignment.
3. Build one sample composition and render locally.
4. Deploy workflow → Sandbox → R2 and verify completion after closing the browser.
5. Test interrupted execution and recovery.

Record quality, latency, resource requirements, and cost. An unavailable capability requires a design revision before dependent implementation.

### Phase 1B — usable generation

1. Owner authentication, collections/indexes, drafts, revisions.
2. Gemini planning and validation.
3. Three layouts, themes, Hindi text/captions.
4. Editing, approvals, narration reuse.
5. Browser preview, background exports, downloads.
6. Consumption visibility and cleanup.

### Phase 1C — reliability and extension

- Exercise retries, cancellation, stale leases, and conflicting tabs.
- Edit during rendering and verify immutable export inputs.
- Add a fourth layout and render an older saved project.
- Rename through configuration and verify approved branding snapshots.
- Test duplicate commands, late asset writes, and cleanup races.

### Phase 2 — integrations within V1

1. Establish account access and OAuth.
2. Add destination review and explicit approval.
3. Upload, processing, reconciliation, reconnect.
4. Test partial success and ambiguous outcomes.
5. Connect published links and cleanup eligibility.

Check account eligibility early in phase 1. Full V1 completes only after both integrations satisfy the PRD acceptance tests.

## 16. Verification and open checks

| Area | Evidence |
| --- | --- |
| Hindi quality | Human pronunciation, glyph, caption, and readability review |
| Preview/export parity | Matching scene timing/order/labels for the same composition |
| Extensibility | Fourth layout added through registry/schema |
| Concurrency | Revision conflicts and immutable operation inputs |
| Idempotency | Duplicate commands reuse jobs/known publications |
| Recovery | Lost dispatch, restarts, and interrupted uploads recover |
| Cleanup | Active/uncertain work protects media; partial deletion resumes |
| Access | Non-owner project/media/publishing requests fail |
| Branding | Central rename updates UI and preserves historical snapshots |
| Publishing | Owner-approved tests verify links and independent outcomes |

Add focused implementation tests for job transitions, fingerprints, cleanup concurrency, and publishing retries. Use representative fixtures for media review.

Open checks include voice ID/settings, model access, Workflows/Sandbox quotas and recovery, Atlas tier/region/transactions, platform permissions, Instagram fetching signed R2 URLs, and final visual/output samples.

TypeScript, MongoDB Atlas, Better Auth with owner-restricted Google sign-in, Vercel Workflows, and the output profile are confirmed. Gemini 3.8 Flash is the updated planner recommendation. One active generation workflow remains a proposed default. Verify account availability and prototype behaviour for provider-dependent implementation details.

Gemini 3.8 Flash is documented as a stable model with structured outputs. Its Standard pricing lists a free tier, subject to account rate limits. Keep model ID configurable and benchmark Hindi drafts before implementation. [Model capabilities](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) · [Pricing](https://ai.google.dev/gemini-api/docs/pricing)

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

MongoDB projects own the immutable language; revision snapshots and job inputs copy it. Shared validation guards all revision writers and planner results. Narration uses the matching voice/language code, and browser/render use matching English or Hindi video fonts.
