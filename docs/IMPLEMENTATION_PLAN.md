# Animarth — V1 implementation plan

Status: F01–F02 accepted; F03 implemented, owner migration/manual acceptance pending; F04–F28 pending\
Date: 2 December 2026

References: [PRD](PRD.md), [system design](SYSTEM_DESIGN.md), [DB design](DB_DESIGN.md), [API design](API_DESIGN.md), [UI design handoff](UI_DESIGN.md), [historical Stitch brief](UI_DESIGN_BRIEF.md).

## 1. Starting point and delivery rules

Maintain [PROJECT_STATUS.md](PROJECT_STATUS.md) as the live progress record: update it for each implementation slice, verification result, blocker and decision. This plan defines delivery approach; the backlog defines scope and dependencies; the tracker records where work actually stands.

Updated decisions: use Gemini Interactions API for application planning (structured JSON, initially `store:false`), Inter for English video text and Noto Sans Devanagari for Hindi video text/captions. Application typography remains open for design review. MongoDB remains the source of revision/context history and Vercel Workflows runs the full pipeline. The prototype still uses `generateContent`; migration occurs during implementation. The product is generic across video subjects, with agriculture only a sample.

Follow the [small-feature backlog](FEATURE_BACKLOG.md) for progressive implementation and dependencies. It refines milestone ordering by building the minimal authenticated/persistent foundation needed for the early hosted-render proof before completing project/editor features. The initial baseline commit is complete and pushed.

Completed: approved 42-second Hindi sample; Gemini planning, ElevenLabs narration/alignment, three Remotion layouts, local export and verification; product, system, database and API designs.

Implemented for F01: responsive Next.js application shell, Projects/Usage/Settings routes, local application fonts, shared display/button components and workflow guide. Not implemented: project persistence/creation, authentication, Atlas collections, hosted jobs/rendering, R2 storage, social connections, or publishing. The sample code remains a prototype, not the production backend. See [F01 evidence](F01_APP_SHELL.md).

Delivery sequence:

1. Commit the local prototype and design baseline.
2. Design the application in Stitch and review the core workflow with the owner.
3. Validate hosted rendering and free account access before investing in the entire dashboard.
4. Build small end-to-end application slices, preserving the approved prototype as a reference.
5. Add both social integrations to finish V1.

No app implementation starts before the UI review and explicit instruction to proceed. Design generation is separate from writing production code. No paid plan, purchased credits or expected overage without discussion and approval. Never commit `.env.local`, generated media, cached provider responses, tokens or signed URLs.

## 2. Milestones at a glance

| ID | Milestone | Depends on | Completion evidence |
| --- | --- | --- | --- |
| M0 | Repository baseline | Existing sample/designs | Initial commit; ignored secrets/media verified |
| M1 | Stitch UI and interaction design | M0 | Reviewed screens, state inventory, reusable tokens/components |
| M2 | Hosted execution proof | M1 and implementation go-ahead | Workflow → Sandbox → R2 export survives closed browser; measured usage |
| M3 | App foundation, identity and persistence | M1; use M2 findings | Owner sign-in, indexed Atlas schema, project CRUD and revision conflict handling |
| M4 | Planning and storyboard editor | M3 | Source-backed plan, editable scenes, proposals, exact revision approval |
| M5 | Narration, captions and preview | M2, M4 | Per-scene reuse, synchronized Player, correction flow |
| M6 | Export, recovery and cleanup | M5 | Reviewed composition exports; safe retries/cancellation/cleanup |
| M7 | Instagram and YouTube publishing | M6; platform access verified | Independent confirmed posts, reconciliation and retained links |
| M8 | Full V1 release review | M7 | Acceptance scenarios pass; operational instructions and owner sign-off |

M6 is the usable generation milestone. It is not completion of full V1, which also requires M7. Work on platform access eligibility can begin during M2 without implementing publishing or making posts.

## 3. M0 — repository baseline

- Stage explicit source/documentation paths and the lockfile; inspect staged names and detect accidentally embedded configured secrets without printing values.
- Verify `.env.local`, `node_modules`, generated audio/video and `artifacts` are ignored.
- Preserve the local sample outside Git; retain the reproducible brief, scripts, fonts dependency, render code and findings.
- Commit with the configured `vrover` author identity. Push the baseline to the configured GitHub repository when authorized as part of repository setup.
- No application deployment or paid resources are created by the commit.

## 4. M1 — Stitch design before implementation

The static UI baseline is accepted with mandatory corrections recorded in [UI_DESIGN.md](UI_DESIGN.md). Use that handoff for selected screen IDs and feature acceptance requirements. The Stitch brief is historical. No further broad design-generation round is required; verify interactions and remaining states in their implementation slices.

### Tasks

1. Establish app navigation and the project step flow: Brief → Storyboard → Preview → Export → Publish/finish.
2. Generate the project dashboard and storyboard workspace first. These determine the shell, density and editing pattern.
3. Review that direction before generating brief, preview, export, settings and phase-2 publishing screens.
4. Specify empty/loading/error/stale/conflict/cleared states alongside happy-path screens. Export and publishing require explicit review/actions; do not add redundant confirmation dialogs. Cleanup and account disconnect use confirmation dialogs.
5. Create desktop and narrow-screen examples; long Hindi strings must remain readable.
6. Selected screen IDs, provisional tokens and corrections are recorded in [UI_DESIGN.md](UI_DESIGN.md). Finalize shared components and application typography in F01; generated HTML is not a production implementation.
7. Walk through one complete sample and a failed/retried generation with the owner. Resolve UX questions and update the API contract if the design reveals missing data.

### Acceptance

- Owner approves the core workflow and visual direction.
- Every destructive or external action is explicit; no auto-publication or cleanup after a download click.
- The UI differentiates the current draft from the version being generated/exported.
- Mobile layout is specified, even if the desktop editor is the main workspace.
- No billing/team/admin screens or fake engagement analytics are added.

## 5. M2 — hosted rendering and account validation

This is an early technical risk check, not a full product build. Use the already generated sample assets where possible to avoid additional AI usage.

### Tasks

- Verify Vercel project linking, Workflow/Sandbox access, actual free allowances, required environment settings and a deployment region compatible with Atlas.
- Create a private development R2 bucket or use the owner's designated bucket with isolated development prefixes. Verify upload, head, signed read, CORS and deletion for one test object.
- Pin a renderer build with the approved font/assets and test a Workflow that starts Sandbox, renders the sample, uploads to R2, validates the object and persists a completion record.
- Close the browser during rendering, then recover status independently of the browser.
- Exercise interrupted dispatch and an interrupted renderer once. Confirm a known stored output is reused rather than rendered again.
- Record rendering duration, memory/runtime constraints, Workflow events and storage use in `docs/HOSTED_RENDER_VALIDATION.md` when measured.
- Check Instagram/YouTube account eligibility and OAuth app requirements early; record access blockers without publishing anything.

### Acceptance / stop conditions

One authenticated hosted sample renders and downloads correctly; its temporary media can be safely deleted. If Sandbox or a required account capability is unavailable on the current plan, stop dependent work, document alternatives and discuss any paid requirement before switching infrastructure. A successful local render is not proof of hosted viability.

## 6. M3 — application, authentication and database

### Tasks

- Add Next.js App Router to the existing TypeScript/React repository. Preserve the existing local sample commands and isolate server-only code from Remotion/browser bundles.
- Build the approved app shell and shared UI primitives: navigation, buttons/forms, scene cards, progress/status display, dialogs and Hindi typography.
- Centralize brand config and capabilities; configure environment validation without logging secrets.
- Integrate Better Auth with Google sign-in, verified owner allowlist and stable subject binding. Keep social publishing OAuth separate.
- Create MongoClient reuse, scoped repositories and versioned schema/index migrations. Bootstrap the owner record and verify required auth/application indexes.
- Implement `/api/me`, `/api/capabilities`, project list/create/read/edit, revision history/adoption and command idempotency.
- Build project dashboard and brief form; debounce/serialize autosave and preserve unsaved edits on conflict.
- Generate an OpenAPI artifact from implemented runtime schemas instead of maintaining a second handwritten contract.
- Add CI for dependency installation, type checks, targeted tests and application build. No provider generation in ordinary CI.

### Acceptance

Only the owner can sign in and access data. A project survives reload. Two tabs editing the same revision yield one accepted save and one visible conflict. Idempotent replays do not create duplicate projects/revisions. No API key appears in client bundles or logs.

### Inputs required at this stage

MongoDB URI/database, owner email, Google OAuth client ID/secret and exact local/hosted callback setup. Generate the Better Auth secret locally during implementation. All credentials remain in ignored local configuration or hosting environment settings.

## 7. M4 — planning and storyboard editing

### Tasks

- Extract provider adapters from prototype scripts into server modules with typed, redacted errors and bounded timeout/retry policies.
- Create versioned layout registry schemas and explicit semantic illustration IDs; remove the sample's scene-index-based illustration choice.
- Use registry-derived capabilities in Gemini structured output and editor controls. Treat source text/model output as data.
- Implement pending job dispatch, workflow claims, operation records, owner generation lease/fence and job polling.
- Add whole-plan and single-scene generation; preserve the prior draft if generation fails.
- Save results as immutable revisions. Present a proposal if the owner edited while planning.
- Build scene text/narration/source/theme editing, hook choice and safe scene reorder/add/remove within limits.
- Implement storyboard review flags and exact-revision approval.
- Persist the effective model and usage. The accepted sample used 3.5 after 3.8 errors; production does not silently switch models.

### Acceptance

A prompt plus notes becomes an editable storyboard in the selected Hindi or English language; one scene can be regenerated without changing the others. Invalid layout references are rejected. A late planner response cannot overwrite newer edits. Approval is bound to the revision actually reviewed.

## 8. M5 — narration, timing and preview

### Tasks

- Move from prototype whole-script synthesis to sequential per-scene synthesis using configured language-specific male voices. George is accepted for the sample only; verify production voice configuration for both languages.
- Include all voice/model/settings/text/override/output parameters in cache fingerprints. Reuse only retained assets in the same project epoch.
- Reserve asset keys before uploads; persist operation outcomes and original/normalized alignment so local processing failures do not trigger duplicate TTS.
- Measure actual media duration; build frame-based captions and scene boundaries using shared timing schemas.
- Implement spoken-text overrides and mapping to displayed captions. Flag ambiguous mappings for review instead of inventing timing.
- Implement caption display edits and visual-only changes without unnecessary resynthesis.
- Integrate Remotion Player with short-lived asset access refresh, play/pause/seek, actual duration and stale-preview indicators.
- Snapshot layout/theme/branding/build versions in immutable compositions. Keep browser and renderer fonts consistent.

### Acceptance

Hindi and English speech/captions/graphics remain synchronized. One narration edit regenerates only affected speech; a visual-only edit reuses audio. Long previews explain the export duration limit. Playback survives renewed signed URLs. Previous successful media remains intact if a replacement fails.

## 9. M6 — export, recovery and cleanup

### Tasks

- Connect the approved-preview action to an export approval, deduplicated job and pinned renderer build.
- Render H.264/AAC portrait MP4 plus selected cover frame; verify codecs, duration, dimensions, frame rate, audio presence and decodability before ready state.
- Expose export history/download and preserve the exact approved input independently of later edits. Do not expose editing controls in the active export UI. Page arrival/reload never starts rendering.
- Complete backend job cancellation protections, safe retry, unknown-outcome handling and reconciliation without adding active-export cancel controls. Fences protect DB commits; remote operations must still be resolved separately.
- Add personal usage summaries that distinguish raw text length, measured provider units, estimates and unknown costs.
- Implement explicit completion confirmation, epoch closing, consumer draining, outstanding write expiry, asset deletion and residual prefix scans.
- Implement media-cleared UI and explicit reopen/new-epoch generation. This is new approved work, not restoration of deleted files; no automatic regeneration.
- Add protected periodic reconciliation only after verifying scheduler availability and costs; do not depend on browser polling for recovery.

### Acceptance

Owner can create, review, export, leave, return, download, confirm a local copy and clear media. Duplicate export requests reuse work. Cleanup cannot delete live inputs or new-epoch assets. A provider timeout cannot silently trigger duplicate chargeable work. Scripts/settings/history remain after clearing media.

## 10. M7 — social integrations, still within V1

### Tasks

- Implement separate social OAuth states, encrypted token storage, expiry/refresh/reconnect, identity verification and safe disconnect.
- Build destination selection and explicit metadata/account/visibility/audience/disclosure review from approved Stitch screens.
- Implement YouTube resumable upload, saved session/video identifiers, processing verification and confirmed links.
- Implement Instagram container creation, retrievable scoped media URL, status polling, publish and confirmed links.
- Check current platform capabilities, permissions and provider attribution/licensing before enabling publication. Do not infer account access from a design document.
- Create independent publication jobs per destination; preserve success on one when the other fails.
- Reconcile ambiguous upload/publish outcomes before retry. Support safe abandonment without claiming it deletes a remote post.
- Keep media until all selected destinations have finished or been safely abandoned.

### Acceptance

Explicitly approved test videos reach the selected accounts with verified outcomes and retained links. Partial failure, expired credentials and lost responses do not create routine duplicate posts. No publishing test occurs without explicit owner authorization for the target/account/settings. Manual download remains available.

## 11. M8 — release and handover

- Run the PRD generation and publishing acceptance journeys with representative Hindi content, including crop/place names, numbers, conjuncts and units.
- Confirm responsive layouts, keyboard navigation, visible focus, readable contrast, form errors and status announcements.
- Add a fourth layout through registry/schema/editor support and verify an older composition still renders.
- Verify central branding rename does not invalidate stored compositions or technical IDs.
- Validate operational recovery: lost dispatch, late renderer, partial deletion, expired media access and uncertain publication.
- Document local/hosted setup, env ownership, schema migration, media cleanup, provider quota failures and restore/export procedure. Verify actual Atlas backup coverage before relying on it.
- Review usage and deployment costs with the owner. Do not label unknown cost as zero.
- Release only when generation and both publishing integrations meet their respective acceptance criteria.

## 12. Implementation structure

| Area | Planned ownership |
| --- | --- |
| `src/app` | Next.js pages, API handlers, auth entry points |
| `src/components` | Approved app UI, editor, status and confirmation components |
| `src/config` | Brand, capabilities, provider defaults, operational limits |
| `src/domain` | Revision/composition/job/publication schemas, hashes and transitions |
| `src/server` | Auth, DB repositories, providers, storage and publication adapters |
| `src/workflows` | Durable stage execution and recovery |
| `src/video` | Versioned layouts/themes/primitives and shared render compositions |
| `scripts` | Local sample, migration and verification commands |
| `tests` | Focused domain, adapter and workflow integration checks |
| `docs` | Product, system/contracts, UI references and operational findings |

Repository layout may be adjusted during the Next.js scaffold, but browser/server boundaries and domain contracts should remain explicit. Avoid rewriting the proven video pipeline merely to adopt generated Stitch HTML.

## 13. Verification strategy

Owner testing preference: run automated checks during implementation, then supply manual scenarios and expected outcomes. The owner performs manual testing; do not independently perform manual browser/UI or exploratory live acceptance checks after development. Record this distinction in PROJECT_STATUS.md.

| Layer | Checks |
| --- | --- |
| Domain | Canonical fingerprints, revision conflicts, approval hashes, Hindi timing, legal state transitions |
| DB/API | Ownership, idempotent replay/conflict, unique indexes, transaction rollback, immutable history |
| Providers | Sanitized errors, unavailable voice/model, quotas, known versus unknown outcomes; mocked by default |
| Media | Representative rendered frames, text overflow, codecs, duration, audio bounds, preview/export parity |
| Workflows | Duplicate dispatch, stale lease/fence, resume known results, cancellation and cleanup races |
| Publishing | Separate outcomes, resumable sessions, reconnect, ambiguous success and media protection |
| UI | Core owner journeys and consequential error states; avoid tests that only repeat component implementation |

Run checks relevant to each change. Use real provider calls only for bounded, necessary integration evidence after checking included allowance. Keep generated artifacts outside Git.

## 14. Sequencing and unresolved setup checks

No fixed delivery date is promised before hosted execution and platform access are measured. Work is tracked by the milestone exit criteria rather than speculative hour estimates.

Before M2: confirm Vercel/Workflow/Sandbox allowance, R2 designation and development access. Before M3: Google OAuth and Atlas settings. Before M7: Meta/YouTube account permissions and OAuth configuration. These are setup checks, not reasons to delay UI design.

UI language starts with English controls and selectable Hindi or English video content/output. Video typography is selected: Inter for English video text, Noto Sans Devanagari for Hindi video text/captions. Finalize application fonts at the F01 visual checkpoint. The accepted visual baseline uses light neutral surfaces, a restrained indigo accent and minimal decoration. The platform is generic across topics; individual video themes remain independent of app colors. Static screens have been reviewed; implementation must satisfy the corrections in the UI handoff.

Implementation go-ahead is recorded. F01 is accepted. F02 is implemented with live owner-session verification pending; F03–F06 provide persistence and hosted feasibility before completing the editor. UI_DESIGN requirements UX01–UX13 are mapped to the responsible features and must be demonstrated before closing those features. No deployment has occurred.

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

Implement selection/locking with project creation, then shared server validation before planning. Test both locale paths, same-language saves, rejected changes on drafts and later stages, revision adoption, and cleanup/regeneration. Verify failure causes no provider calls or new revisions.

## Delivery update — 2 December 2026

The owner authorizes related features to be implemented together without repeated permission. Deliver meaningful browser-testable milestones; the agent performs migrations and automated checks, while the owner tests UI workflows. F07/F08 drafts now follow F03 directly because saving ideas does not require hosted rendering. F06 remains a production-export prerequisite. See PROJECT_STATUS.md for current evidence.
