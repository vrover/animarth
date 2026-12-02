# Animarth — V1 database design

Status: Implementation specification; not deployed\
Date: 1 December 2026\
Related: [PRD](PRD.md) · [System design](SYSTEM_DESIGN.md) · [API design](API_DESIGN.md) · [Sample findings](SAMPLE_PIPELINE.md)

## 1. Scope and decisions

Implementation update (F03, 2 December 2026): shared connections, owner-scoped project reads and explicit plan/migrate/check commands are implemented. Initial migration covers owners/projects validators and required auth/owner/project indexes. Later features add their own collection schemas/indexes; the full collection design below is not yet implemented. See [F03 handoff](F03_DATABASE_FOUNDATIONS.md). The owner will apply and verify the live migration.

Planner interface is Gemini Interactions API, initially stateless with `store:false`. Revision snapshots supply request context; MongoDB remains authoritative. Store returned interaction/request IDs in operation provenance when available, but do not depend on remote conversation retention or `previous_interaction_id` for reconstruction. Provider model remains separately configurable.

MongoDB Atlas stores application metadata and durable operation records. R2 stores audio, alignment files, cover images, and MP4s. Vercel Workflows executes jobs; MongoDB is not the workflow engine. This design supports the single owner in V1 while consistently scoping records by owner.

The owner accepted the 42-second Hindi sample on 1 December 2026. The prototype used one narration request; the application uses **per-scene audio** to support editing and reuse. Store a narration strategy version so a future whole-script strategy does not require redesigning the database.

Implementation defaults: Hindi (English selectable), configurable male voice per language (George accepted for the sample), 1080 × 1920 at 30 fps, target 30–60 seconds, export maximum 60 seconds, one active expensive generation job per owner. The duration limit is an application default, not a platform limit. Long previews remain reviewable but must be shortened before export. Gemini 3.8 remains configured; 3.5 produced the accepted sample. Persist the model actually used and never silently substitute it.

No billing, subscription, customer quota, team, or credit-ledger collections in V1. Usage records are for personal consumption and diagnostics.

## 2. Conventions and bounds

| Concern | Convention |
| --- | --- |
| Application IDs | UUID v4 strings in `_id`; API maps `_id` to `id`. Foreign keys use the same type. Illustrative names such as `projectId` below denote real UUIDs. |
| Auth IDs | Better Auth owns its ID format. `owners.authUserId` stores its opaque string representation; do not coerce it into an application UUID. |
| Ownership | Every project-related record contains `ownerId` and `projectId`. Repository queries filter by owner, even when `_id` is known. |
| Dates | BSON Date, UTC. API uses RFC 3339 UTC strings. Advisory date is an optional date-only `YYYY-MM-DD` string. |
| Common fields | `_id`, `schemaVersion: 1`, `createdAt`; mutable records also have `updatedAt`. |
| Optional fields | Absent when unknown; use explicit `null` only for a documented nullable field. |
| Hashes | Lowercase SHA-256 over versioned canonical JSON; stable key ordering, ordered arrays preserved, NFC text normalized before approval/synthesis. Exclude IDs, dates and temporary URLs from semantic fingerprints. |
| Money | Optional integer `estimatedCostMicros` with ISO currency and `rateVersion`; never infer actual billing from an estimate. |
| Atomic writes | Short transactions with snapshot reads and majority writes for cross-collection invariants. External calls never occur inside a transaction. |
| Validation | Shared runtime schemas in application code, MongoDB validators for required fields/types/enums, indexes for uniqueness. MongoDB does not enforce foreign keys; repositories validate references. |

Initial configurable limits:

- Topic 500 characters; audience 300; takeaway 500; title 120.
- Up to 10 source passages, 5,000 characters each, total 20,000; optional HTTPS source URL <=2,048 characters. URLs are citations, not fetched automatically.
- 1–12 scenes; each narration <=600 characters, total <=3,000. A saved brief may have zero scenes; approval requires at least one.
- Titles <=60 characters, labels <=40, with stricter layout-specific bounds. Unicode limits count code points; display measurement remains a renderer preflight concern.
- API JSON body <=256 KiB; one revision <=256 KiB serialized; one composition <=1 MiB; max 1,000 caption groups per composition. These are conservative app limits.
- Diagnostic messages <=2,000 characters. Never embed unbounded provider responses or base64 media in MongoDB.

[MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/) provide multi-document atomicity; single-document updates are already atomic. Use embedded scenes to keep common reads simple.

## 3. Relationships

```mermaid
erDiagram
    OWNERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ REVISIONS : retains
    REVISIONS ||--o{ COMPOSITIONS : produces
    COMPOSITIONS ||--o{ EXPORTS : renders
    PROJECTS ||--o{ APPROVALS : records
    PROJECTS ||--o{ JOBS : runs
    JOBS ||--o{ OPERATIONS : attempts
    OPERATIONS ||--o{ USAGE_EVENTS : measures
    PROJECTS ||--o{ ASSETS : retains
    EXPORTS ||--o{ PUBLICATIONS : publishes
    OWNERS ||--o{ CONNECTIONS : authorizes
    CONNECTIONS ||--o{ PUBLICATIONS : receives
    OWNERS ||--o{ COMMANDS : deduplicates
    OWNERS ||--|| OWNER_EXECUTION : serializes
```

Phase 1 creates the generation collections. Phase 2 adds `connections`, `publications`, and `oauthStates`. Better Auth creates its own auth collections; do not handcraft their schema from these application examples.

## 4. Collection specifications

### 4.1 `owners`

One app owner document: `authUserId`, `authProvider: "google"`, `authSubject`, `verifiedEmail`, `enabled`, and `preferences` containing locale, time zone, theme, and default voice/model preferences. Preferences are copied into revisions; changing them does not mutate existing projects.

Bootstrap only after Google identity and verified email match the configured allowlist. Bind the resulting provider subject. Subsequent requests require an enabled owner and matching auth user; never trust a client-provided owner ID. Changes to the allowlist are deployment configuration, not a public API.

F02 implementation: owner `_id` remains a UUID v4. A unique `slot: "primary"` field serializes first-owner bootstrap in this single-owner V1. `$setOnInsert` never replaces an existing identity or re-enables a disabled owner. Bootstrap occurs only after a verified persisted Google session is read, not inside a potentially rolled-back OAuth transaction. F02 initializes the minimal auth/owner indexes; F03 owns the remaining application schema/index migration work. See [F02 implementation notes](F02_AUTHENTICATION.md).

Keep API keys in server environment secrets. They do not belong in owner records. Better Auth session/account secrets remain within its adapter boundary. Verify its actual indexes after initialization before permitting sign-in. [Better Auth MongoDB adapter](https://better-auth.com/docs/adapters/mongo).

### 4.2 `projects`

The project document is the lifecycle serialization point. Fields:

| Field | Type and purpose |
| --- | --- |
| `ownerId`, `title` | Ownership and current display title |
| `currentRevisionId`, `currentRevisionNumber` | Current editable head, initially revision 1 |
| `nextRevisionNumber` | Next sequence number to allocate, initially 2; candidates also consume numbers |
| `mediaEpoch` | Positive integer, initially 1 |
| `mediaState` | `open`, `closing`, `cleared` |
| `lifecycleVersion` | Incremented on commands and guarded worker commits that acquire/release media use |
| `latestCompositionId`, `latestExportId` | Optional convenience pointers, never proof of freshness or availability |
| `cleanupJobId` | Optional current cleanup operation |
| `completion` | Optional owner confirmation, time, basis, target epoch, and manual post URLs |
| `lastActivityAt` | Dashboard sort key; distinct from document maintenance time |

The UI stage (`draft`, `planning`, `preview_ready`, etc.) is derived from the head, matching outputs, job state, and media state. Do not make one status string the authority for all concurrent actions. In particular, an export of revision 4 can finish while revision 5 is being edited.

### 4.3 `revisions`

Immutable content snapshots: `ownerId`, `projectId`, `number`, optional `parentRevisionId`, `origin` (`user`, `planner`, `scene_regeneration`), optional `generationJobId`, `contentHash`, and `content` below.

```typescript
type RevisionContent = {
  title: string;
  brief: {
    topic: string; audience: string; takeaway?: string;
    language: 'hi-IN' | 'en-IN'; targetSeconds: number;
    agriculture?: { crop?: string; location?: string; growthStage?: string; advisoryDate?: string };
  };
  sources: Array<{ sourceId: string; title: string; text: string; url?: string }>;
  hooks: Array<{ hookId: string; text: string }>;
  selectedHookId?: string;
  theme: { id: string; version: number };
  // Saved briefs may be unconfigured; narration requires a resolved voice.
  voice: null | {
    provider: 'elevenlabs'; voiceId: string; modelId: string;
    languageCode: 'hi' | 'en'; stability: number; similarityBoost: number;
    style: number; speakerBoost: boolean;
    outputFormat: 'mp3_44100_128'; strategyVersion: 'per-scene-v1';
  };
  scenes: Array<{
    sceneId: string;
    layout: { id: string; version: number };
    eyebrow?: string; title: string; narration: string;
    spokenOverrides: Array<{ start: number; end: number; spoken: string }>;
    visualDescription: string;
    params: Record<string, unknown>;
    animationCues: Array<{ elementId: string; anchor: unknown }>;
    sourceRefs: Array<{ sourceId: string; start?: number; end?: number }>;
    reviewFlags: Array<{ code: string; message: string }>;
    captionOverrides: Array<{ audioFingerprint: string; segmentId: string; text: string }>;
  }>;
};
```

`params` and `anchor` are discriminated, registry-validated objects in implementation, not arbitrary client JSON. Source and spoken-override ranges are half-open Unicode code-point offsets in NFC text. Reject overlapping spoken overrides or ranges that split grapheme clusters. Store the exact final spoken text with narration operations. Caption overrides reference existing timed segments and the audio fingerprint; stale overrides produce a review flag rather than applying to new audio.

`plannerProvenance`, when present, contains provider, actual model, prompt version, catalogue hash, source revision ID, generation time, and operation ID. Source references establish provenance, not automatic factual verification.

Allocate revision numbers through the project counter inside a transaction. Planner outputs always create a revision. If the head no longer equals the source revision, leave the new revision as a **proposal**; do not advance the head. Proposal status is a relationship derived from the generation job and current head, not a mutation to content. Adopting an old proposal creates a new revision with its content and the current revision as parent.

### 4.4 `compositions`

Immutable, validated renderer snapshots: `ownerId`, `projectId`, `revisionId`, `revisionHash`, `mediaEpoch`, `compositionHash`, `rendererBuildId`, `layoutCatalogueVersion`, theme and brand snapshots, output profile, `durationInFrames`, and `sceneTimeline`.

Each timeline entry contains `sceneId`, `fromFrame`, `durationInFrames`, `audioAssetId`, `alignmentAssetId`, `audioFingerprint`, `audioOffsetFrames`, local caption segments and word timings, resolved animation frames, and the validated visual payload. Captions use integer frame intervals `[startFrame,endFrame)` relative to the scene, plus stable segment IDs. Retain provider second-based alignment in R2 for diagnostics; convert once using a versioned timing policy. Display captions never split grapheme clusters.

Audio duration is measured from the actual media, not solely the final alignment timestamp. Frames must cover it plus explicit padding. Scene boundaries are consecutive; V1 fades visual elements without overlapping narration. Store `timingPolicyVersion` and `validation` (bounds, audio, fonts/layout checks, duration, warnings). A composition is inserted only when its dependency assets are ready. Its media availability is derived from those assets and epoch; the immutable record survives cleanup.

Do not persist signed URLs. Return them separately through the API. Keep raw alignment files in the same epoch and cleanup manifest as audio.

### 4.5 `approvals`

Append-only: `ownerId`, `projectId`, `kind` (`storyboard`, `export`, `publication`), `targetId`, `targetHash`, optional `mediaEpoch`, `approvedAt`, `actorAuthUserId`, and `payloadSnapshot`.

Storyboard targets a revision hash; export targets a composition hash and encoding profile; publication targets an export hash plus connection identity and exact posting metadata. Store `approvalHash` over kind, target and approved payload. Identical approvals can be reused. An approval does not authorize a changed hash. Old approvals remain historical; they do not make a newer draft approved.

### 4.6 `commands`

Adds request deduplication for every application mutation, including edits and cleanup, rather than relying only on generation jobs. Fields: `ownerId`, `scope` (method + normalized route including resource ID), `idempotencyKey`, `requestHash`, `responseStatus`, `responseSnapshot`, `resourceIds`, `createdAt`.

Insert the command and resulting DB changes in the same transaction. The response snapshot contains IDs/status only, never signed URLs, tokens or media. A matching key/hash returns the original response. The same key with a different hash returns conflict. Do not TTL-delete command records in V1; premature expiry could replay an old publish request. Failed validation or rolled-back requests do not create a committed command.

OAuth start/disconnect have the specialized recovery rules in the API document. Start stores only an authorization-attempt reference, not a plaintext authorization URL.

### 4.7 `jobs`

Fields: `ownerId`, `projectId`, `kind` (`plan`, `prepare_preview`, `render`, `publish`, `cleanup`, `reconcile_publication`, `disconnect_connection`), `input` immutable IDs/hashes/config snapshot, `mediaEpoch` for media jobs, `state`, `stage`, `progress`, `attempt`, `maxAttempts`, `dispatch`, `runId`, `fence`, `leaseExpiresAt`, `nextAttemptAt`, `cancelRequestedAt`, `error`, `outputs`, `startedAt`, `completedAt`. Connection-disconnect jobs have `connectionId` instead of `projectId`; their operations inherit that scope. All other job kinds require project ownership. Only plan/prepare_preview/render consume the generation slot.

`dispatch` contains `state: pending|started`, attempt count, and last dispatch time. The committed pending job acts as an outbox. A protected reconciler starts missed workflows. Workflow claims use compare-and-set so duplicate launches cannot run the same generation twice.

`progress` has a stage and optional completed/total units; do not invent percentages when provider progress is unavailable. `error` contains a safe code, message, retry classification, optional operation ID and occurrence time. No token-bearing URLs or raw stack/provider response bodies in API-facing error fields.

States: `queued`, `running`, `waiting`, `retryable_failed`, `needs_attention`, `cancel_requested`, `cancelled`, `succeeded`. Terminal timestamps are set for successful/cancelled attempts; an explicit retry increments the attempt and clears the active attempt's terminal fields while preserving operation history. `needs_attention` can represent either a safe blocked request or an uncertain external side effect; `error.outcomeUnknown` distinguishes them.

`activeInputHash` exists only while a job is queued, running, waiting, retryable-failed, cancellation-pending, or awaiting resolution. A partial unique index prevents duplicate active jobs for the same project/kind/input even with different request keys. Unset it when safely succeeded, cancelled, or explicitly superseded. Never unset merely because a lease expired.

### 4.8 `operations`

Each actual external attempt gets a separate document: `ownerId`, `projectId`, `jobId`, `stage`, `logicalKey`, `attemptNumber`, `provider`, `requestHash`, `effectiveConfig`, `state`, `startedAt`, `finishedAt`, optional `providerRequestId`, `remoteIds`, `assetIds`, `lastCheckedAt`, `outcomeUnknown`, and safe error.

States: `intent`, `submitted`, `succeeded`, `failed`, `unknown`, `reconciled`. Save intent before the call. A crash between submission and recording the response makes the result **unknown**, not safely failed. Store provider results or remote IDs before moving to dependent work. New attempts reuse a known success or reconcile an unknown result before sending again.

Separate logical operation identity from transport attempts so duplicate usage is visible. TTS logical keys include scene ID and audio fingerprint. Sandbox and publication session details are server-only; bearer session URLs are encrypted. Retain uncertain usage even if a later retry succeeds.

### 4.9 `assets`

Fields: `ownerId`, `projectId`, `mediaEpoch`, `kind` (`audio`, `alignment`, `video`, `cover`, `intermediate`), `bucket`, `objectKey`, `status`, `sourceFingerprint`, `generatingJobId`, `operationId`, `attemptId`, `sha256`, `byteLength`, `contentType`, optional `durationSeconds`, `metadata`, and lifecycle dates.

States: `reserved`, `uploading`, `ready`, `orphaned`, `deleting`, `deleted`. Reserve object keys before granting upload access. Store `writeCapabilityExpiresAt` when issuing a signed write URL; extend the maximum on renewal. Verify object size/hash/media metadata before marking ready. A stale worker output is orphaned, not attached to the project.

Keys are generated by the server:

```text
projects/{projectId}/epochs/{epoch}/audio/{assetId}.mp3
projects/{projectId}/epochs/{epoch}/alignment/{assetId}.json
projects/{projectId}/epochs/{epoch}/exports/{jobId}/{attemptId}.mp4
projects/{projectId}/epochs/{epoch}/covers/{assetId}.png
disposable/{jobId}/{attemptId}/...
```

Audio reuse fingerprint includes canonical spoken text, overrides/mapping version, voice ID, model, all voice settings, language, output format and narration strategy. Cache scope includes owner, project and epoch. `ready` is necessary but insufficient for reuse: verify retention/epoch and missing-object recovery. Do not globally deduplicate assets across projects because their cleanup lifetimes differ.

### 4.10 `exports`

Fields: `ownerId`, `projectId`, `compositionId`, `compositionHash`, `mediaEpoch`, `encodingProfile`, `rendererBuildId`, `exportFingerprint`, `approvalId`, `jobId`, `state` (`queued`, `rendering`, `ready`, `failed`), optional `videoAssetId`, `coverAssetId`, `coverFrame`, and `validation`.

Fingerprint includes composition hash, pinned build, encoding profile, and selected cover frame. Encoding profile is initially fixed to H.264/AAC, 1080 × 1920, 30 fps. Validation includes actual duration, frame rate, dimensions, codecs, decodability and audio presence. Failed attempts retain diagnostics and may be retried on this record. Cleanup changes asset availability, not the historical fact that an export completed.

### 4.11 `connections` — phase 2

Fields: `ownerId`, `platform`, `remoteAccountId`, safe `displayName`, `scopes`, `status`, `credentialsVersion`, encrypted token envelope, token expiry, `refreshLease`, timestamps and last safe error. States: `connected`, `reconnect_required`, `disconnecting`, `disconnected`.

Encryption envelope: `keyVersion`, `nonce`, `ciphertext`, `authTag`, with owner/platform/connection ID bound as associated data. Keys live outside MongoDB. Serialize refresh; compare credentials version before writing rotated tokens. Reconnect may update the same identity, but a different remote account creates a different connection and needs a new publication approval. Retain disconnected identity records for publication history; remove usable credentials once safe revocation/termination finishes.

### 4.12 `publications` — phase 2

One record per export and connection: `ownerId`, `projectId`, `exportId`, `mediaEpoch`, `connectionId`, `platform`, `remoteAccountIdSnapshot`, `currentApprovalId`, `approvedPayload`, `payloadHash`, `state`, `jobId`, remote IDs, `postUrl`, processing checks, last error, `mediaDependencyReleasedAt`, and optional abandonment resolution.

Metadata is a platform-discriminated structure. YouTube includes title, description, tags, privacy, audience and synthetic-content answers. Instagram includes caption and supported cover/share settings. Capabilities are checked when the integration is built; unsupported fields are rejected, not silently discarded.

States: `queued`, `uploading`, `processing`, `published`, `reconnect_required`, `retryable_failed`, `reconciliation_required`, `abandoned`. Remote IDs include Instagram container/post ID or YouTube upload session/video ID. Upload session URLs are encrypted. Successful publication requires processing success and verification of approved destination/visibility; upload acceptance is insufficient.

Approvals preserve metadata history. A pre-submission failed record can accept a newly approved payload. Once a remote side effect may exist, reconcile before changing the payload. V1 does not intentionally republish the same export to the same connection or edit an existing remote post.

Abandonment stops future work; it cannot retract an already-published post. Keep media dependency until workers and platform fetches are known to have ended. Retain post URLs and remote IDs after cleanup.

### 4.13 `usageEvents`

Append measured observations: `ownerId`, `projectId`, `jobId`, `operationId`, `eventKey`, `provider`, `metric`, `quantity`, `unit`, `measurement` (`measured`, `estimated`, `unknown`), optional cost estimate/rate/currency, and `occurredAt`.

Examples: Gemini input/output/thinking tokens; ElevenLabs raw script characters versus provider-reported charged units; Sandbox seconds; encoded video seconds and bytes. Do not sum heterogeneous units. Unknown quantity is absent, never zero. Aggregate by provider/metric/unit and expose uncertainty separately. Sample evidence: a 550-character script consumed 440 provider-reported allowance units. An account-wide before/after delta is an observation, not exact operation billing if other activity occurred. Label it `account_delta` and avoid double-counting it with operation metrics.

### 4.14 `ownerExecution`

One document keyed by owner ID, with `activeGenerationJobId`, `leaseExpiresAt`, and monotonic `fence`. Claim in a short transaction; only the current fence can advance a job or commit output. A late worker can still finish externally, so reconcile its provider/Sandbox operation before starting a replacement. Lease expiry alone never proves safety. Publishing and cleanup do not consume this generation slot, but use project media guards.

### 4.15 `oauthStates` — phase 2

Ephemeral authorization attempts: `ownerId`, `platform`, `stateHash`, encrypted PKCE verifier if used, bound session reference/hash, allowlisted relative return path, `expiresAt`, `consumedAt`, and exchange status. Use 10-minute expiry, one-time claim, and constant-time state verification. A callback must also match the owner session. Provider errors consume or invalidate the attempt. An interrupted token exchange requires a fresh authorization attempt unless its known outcome can be recovered.

TTL is housekeeping only: enforce expiry in application code because deletion is asynchronous. [MongoDB TTL](https://www.mongodb.com/docs/manual/core/index-ttl/).

## 5. Required indexes

All collections have the `_id` unique index. Below, `U` means unique and `P` a partial filter. Indexes are named in migrations; do not create them on every API request.

| Collection | Keys / constraints | Purpose |
| --- | --- | --- |
| owners | `authUserId:1` U; `authProvider:1,authSubject:1` U | Identity binding |
| projects | `ownerId:1,lastActivityAt:-1,_id:-1` | Dashboard pagination |
| revisions | `projectId:1,number:1` U; `ownerId:1,projectId:1,createdAt:-1` | Revision allocation/history |
| compositions | `projectId:1,mediaEpoch:1,compositionHash:1` U; `ownerId:1,projectId:1,revisionId:1,createdAt:-1` | Reuse and preview lookup |
| approvals | `ownerId:1,projectId:1,approvalHash:1` U | Exact approval reuse |
| commands | `ownerId:1,scope:1,idempotencyKey:1` U | Request replay protection |
| jobs | `ownerId:1,projectId:1,kind:1,activeInputHash:1` U, P: string `activeInputHash`; `dispatch.state:1,createdAt:1`; `state:1,nextAttemptAt:1`; `ownerId:1,projectId:1,createdAt:-1`; `state:1,leaseExpiresAt:1` | Active dedup, outbox, retry, history, stale detection |
| operations | `jobId:1,stage:1,logicalKey:1,attemptNumber:1` U; `state:1,lastCheckedAt:1` | Attempt dedup/reconciliation |
| assets | `bucket:1,objectKey:1` U; `ownerId:1,projectId:1,mediaEpoch:1,status:1`; `projectId:1,mediaEpoch:1,kind:1,sourceFingerprint:1,status:1` | Cleanup and cache lookup |
| exports | `projectId:1,mediaEpoch:1,exportFingerprint:1` U; `ownerId:1,projectId:1,createdAt:-1` | Render reuse/history |
| connections | `ownerId:1,platform:1,remoteAccountId:1` U | Account identity |
| publications | `exportId:1,connectionId:1` U; `ownerId:1,projectId:1,mediaEpoch:1,state:1`; `state:1,nextCheckAt:1` | Publish dedup, cleanup guard, reconciliation |
| usageEvents | `operationId:1,eventKey:1` U; `ownerId:1,occurredAt:-1`; `ownerId:1,projectId:1,occurredAt:-1` | Usage dedup/reporting |
| ownerExecution | `_id` is ownerId | Single generation slot |
| oauthStates | `stateHash:1` U; `expiresAt:1` TTL 0 | One-time authorization and expiry |

Partial unique indexes constrain only matching documents. Omit `activeInputHash` entirely when released; use a `$type: "string"` filter. [Partial index behavior](https://www.mongodb.com/docs/manual/core/index-partial/).

## 6. Atomic operation recipes

### Create or edit a project

Create: insert command, project, and initial revision in one transaction. Edit: match owner/project/currentRevisionId, allocate number, insert new revision, advance head/title, update activity, and insert command atomically. A compare-and-set miss returns `REVISION_CONFLICT`. A title edit is a revision too. Do not silently overwrite another tab's changes.

### Accept a generation command

Check idempotency first. Validate target ownership, current revision/hash where required, approval, and epoch. Touch the project lifecycle record; insert queued job with `dispatch.state=pending` and command. Commit, then launch workflow. A dispatch failure leaves a recoverable queued job rather than returning a misleading generation failure. The reconciler handles the launch gap.

Planning has no asset dependency but still uses the generation slot. Preview/render commands require `mediaState=open`. Successful outputs of an older revision remain accessible but do not update latest-current pointers unless the head still matches.

### Commit a worker result

External response → save operation outcome and reserved assets → verify stored output → transaction checks job fence, current lease, epoch and lifecycle state → attach composition/export and complete job → release owner slot. On a rejected fence or closing epoch, preserve the operation outcome for reconciliation and classify uploaded assets as orphaned. Never attach them to a newer epoch.

### Retry an operation

Keep the same job and immutable input. Increment attempt only through an explicit/reconciled transition. Resume known successful operations. Unknown TTS/render/publication outcomes go to review or provider reconciliation before new requests. A job with changed inputs is a new job, not a retry. Deduplicate concurrent retry commands through job state and active input hash.

### Clear media and regenerate

1. Check expected epoch and explicit owner confirmation. Persist it and a cleanup job; set project `mediaState=closing` in one transaction. Do not release a live consumer simply because cleanup was requested.
2. Closing blocks new media consumers and signed access issuance. Existing work receives cancellation/drain requests. Wait for confirmed termination or safe completion, resolve unknown remote outcomes, and wait for outstanding signed writes to expire.
3. Enumerate all asset/attempt keys in that epoch. Asset records form the durable deletion manifest, with a residual prefix scan finding orphan writes. Cleanup job records scan cursor and blocker IDs, not an unbounded array of keys.
4. Delete objects in bounded batches; object-not-found is success. Mark asset `deleted` only after confirming absence. Retry failures without reopening the epoch.
5. Verify no live consumers, write capabilities or residual objects remain; mark project `cleared`. Retain metadata and publication links. An active or uncertain destination prevents completion.
6. Owner can reopen a cleared project through regeneration: atomically increment epoch and set `open`. A new preview job uses the approved current revision; no old media is assumed available. Closing projects cannot reopen mid-cleanup.

The API may return a queued/waiting cleanup job even when deletion is blocked. A timeout does not force deletion. If publishing partially succeeded, unresolved destinations must succeed or be explicitly and safely abandoned.

## 7. Retention, security and operations

- No TTL on projects, revisions, approvals, commands, jobs, operations, assets, exports, publications or usage in V1. Cleanup removes media bytes, not the history needed to explain them.
- R2 lifecycle rules apply only to dedicated disposable fragments. No blanket expiry on active project media.
- Encrypt social credentials and resumable-upload bearer URLs. Signed read/write URLs are generated when needed and excluded from logs, immutable snapshots and command responses.
- Use separate development/production databases and buckets/prefixes. Restrict app DB user to the application database. Reuse the MongoClient across warm requests; select deployment region near app execution.
- Schema/index changes are explicit versioned migrations with an idempotent migration ledger (infrastructure metadata). Dry-run existing data and check uniqueness before creating indexes. No destructive migration in the initial setup.
- Verify Atlas transaction support, connectivity, required auth/application indexes and basic restore/export procedure before hosted writes. Do not assume backups are included in the chosen free plan; decide backup coverage during deployment without silently enabling paid services.
- Auth retention and schema follow the pinned Better Auth adapter. Application migrations do not delete or rewrite auth documents casually.

## 8. Required implementation checks

1. Two edits of one head: exactly one advances it; the other returns conflict.
2. Duplicate command with same body: same IDs; changed body with same key: conflict.
3. Two workflow starts: one job claim and one generation side effect.
4. Planner finishes after an edit: saved proposal, unchanged current head.
5. Audio reuse after visual-only edit; no reuse after voice/settings/text change.
6. Worker lease expires while Sandbox continues: replacement waits for reconciliation.
7. Cleanup races with narration/export/upload: no new attachment or deletion of live inputs.
8. Late writes to an old epoch cannot damage a regenerated epoch.
9. Unknown publication outcome cannot be retried into a duplicate post.
10. Usage observations are deduplicated without treating unknown costs as zero.

These are acceptance scenarios for implementation, not claims that Atlas or hosted workflow tests have already run.

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

Add required immutable `projects.language: "hi-IN" | "en-IN"`, set atomically with revision 1. This is authoritative. Every revision snapshot `content.brief.language` must match it; `voice.languageCode` must match (`hi` / `en`). Enforce this in the shared revision writer for saves, planner proposals, scene regeneration, and adoption before persistence or job dispatch. MongoDB enum validation alone cannot enforce immutability or cross-document equality. Cleanup preserves this field.
