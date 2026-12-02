# Animarth — progressive feature backlog

Status: F01–F03 Complete; F07/F08 project-draft milestone In review. See [current tracker](PROJECT_STATUS.md) for live progress. Group related features into browser-testable milestones without repeated permission requests; the agent runs migrations and automated checks, and the owner tests in the browser.

References: [Implementation plan](IMPLEMENTATION_PLAN.md) · [UI handoff and corrections](UI_DESIGN.md) · [Historical Stitch prompts](UI_DESIGN_BRIEF.md) · [API design](API_DESIGN.md) · [DB design](DB_DESIGN.md).

## Accepted decisions

- Generic motion-graphics platform. Agriculture is a sample; V1 supports Hindi or English per video, portrait video and reusable layouts.
- Gemini Interactions API for app planning, structured JSON and initially stateless `store:false` calls. MongoDB owns revision/context history; Vercel Workflows coordinates the full pipeline. The prototype still uses `generateContent`; migration is planned, not complete. Validate the selected model/SDK contract and usage with a bounded integration call.
- Confirmed video typography: Inter for English video text and Noto Sans Devanagari for Hindi video text/captions. Central video font tokens and matching fonts in Player/render. Application typography remains open for Stitch review.
- D01/D02 visual references are accepted; D03/D04 references are accepted with remaining states/corrections tracked in the UI handoff. F01's Inter application font with Hindi fallback is accepted separately from video typography. F02 auth is implemented with live-session verification pending; remaining application features are planned.

## Small, demonstrable features

| ID | Feature | Dependency | Done when |
| --- | --- | --- | --- |
| D01 | Dashboard design | Baseline | Shell, generic identity and typography reviewed |
| D02 | Brief/storyboard design | D01 | One idea flows into an understandable editable scene list |
| D03 | Preview/export/cleanup design | D02 | Approval, outdated preview and cleared-media states reviewed |
| D04 | Settings/publishing/mobile design | D03 | Remaining screens share tokens and responsive rules |
| F01 | Next.js shell and fonts | D01–D04, implementation go-ahead | Navigation and reviewed app fonts support English/Hindi content; sample commands still run |
| F02 | Owner Google sign-in | F01 | Owner enters; other identities are rejected |
| F03 | Atlas and schema bootstrap | F02 | Scoped repositories, required indexes and owner record verified |
| F04 | Private R2 asset round trip | F03 | Upload, temporary read, verification and deletion work |
| F05 | Persistent job status | F03 | Deduplicated job acceptance, polling and pending-dispatch recovery work |
| F06 | Hosted sample render | F04,F05 | Workflow/Sandbox/R2 export survives closed browser; usage measured |
| F07 | Create/list projects | F03 | New brief persists after reload; repeat request creates no duplicate |
| F08 | Autosave/revision history | F07 | Immutable saves; conflicting tabs preserve unsaved work |
| F09 | Gemini Interactions adapter | F05,F08 | Bounded stateless request yields validated JSON and recorded model/usage |
| F10 | Full storyboard generation | F09 | Notes produce supported scenes/hooks; failures preserve existing draft |
| F11 | Scene editor/layout registry | F10 | Edit/reorder with generic layouts and semantic illustration IDs |
| F12 | Regenerate scene/adopt proposal | F11 | Other scenes unchanged; late results cannot overwrite newer edits |
| F13 | Storyboard approval | F12 | Exact reviewed revision/hash recorded |
| F14 | Per-scene Hindi/English narration | F04,F13 | Configured language-specific male voice produces playable scene audio and alignment |
| F15 | Audio reuse/pronunciation | F14 | Only affected speech regenerates; settings included in fingerprint |
| F16 | Captions/timing correction | F15 | Hindi shaping preserved; bad alignment flagged; display edits reuse audio |
| F17 | Narrated preview | F16 | Seek, duration, URL refresh and stale/current distinction work |
| F18 | Approve/export preview | F06,F17 | Reviewed version renders validated MP4/cover; duplicates reuse work |
| F19 | Download/export history | F18 | Return later and download retained versioned output |
| F20 | Retry/reconcile UI and cancellation safeguards | F19 | Safe work resumes; unknown outcomes never blindly repeated; no active-export cancel UI |
| F21 | Personal usage view | F20 | Measured/estimated/unknown quantities separated by unit |
| F22 | Finish and clear media | F20 | Waits for dependencies, resumes partial deletion, preserves metadata |
| F23 | Regenerate cleared project | F22 | New epoch protected from late cleanup |
| F24 | Social account connections | F23, account eligibility | Secure connect/reconnect/disconnect with verified identity |
| F25 | YouTube publication | F24 | Explicitly approved upload resumes and yields confirmed link |
| F26 | Instagram publication | F24 | Approved container processes and yields confirmed post link |
| F27 | Both destinations and partial recovery | F25,F26 | Independent outcomes and safe reconciliation protect media |
| F28 | V1 acceptance/operations | F27 | Owner journey, access, Hindi and English quality, extension and recovery checks pass |

F05 includes operation intent, owner scoping, idempotency and fencing foundations. F20 completes recovery UI and expanded coverage; safety is not deferred until then. Storage/API/UI changes ship with the feature that needs them.

## Review checkpoints

1. D01–D04: static baseline review complete with implementation corrections; no broad Stitch regeneration needed. UX01–UX13 in the UI handoff remain open until verified in the mapped features.
2. F01–F06: minimal authenticated foundation plus early hosted feasibility. This refines M2/M3 ordering: only the foundations required for the render proof precede it; full editor work waits.
3. F07–F13: complete idea → approved storyboard journey.
4. F14–F23: usable personal generation pipeline, phase 1.
5. F24–F28: both publishing integrations complete full V1.

## Per-feature delivery

- The agent runs automated checks and supplies manual testing scenarios; the owner performs manual testing. Do not perform manual browser/UI or exploratory live acceptance checks on the owner's behalf. Record user acceptance and automated evidence separately.
- Maintain current feature status, evidence, blockers and decisions in [PROJECT_STATUS.md](PROJECT_STATUS.md) during each implementation slice. This backlog owns scope/dependencies; the tracker owns live progress.
- Implement one small reviewable outcome using the selected screens, contracts and mapped UX01–UX13 requirements in [UI_DESIGN.md](UI_DESIGN.md). Conflicting screenshot copy does not override the handoff.
- Include meaningful checks for ownership, revisions, retries, captions or media safety as relevant; mock providers in routine tests.
- Demonstrate the slice, record evidence/limitations, then update its status in the project tracker.
- Preserve working sample behavior; do not rewrite it merely to adopt generated Stitch HTML.
- Check available allowance before necessary live calls. Discuss paid requirements before spending. Feature completion does not automatically authorize deployment or social publication.

No fixed completion dates until hosted feasibility and platform permissions are measured.

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

F07: select and persist language at creation; read-only after first save/generation. F08/F12: reject changes through saves/adoption. F10/F14/F17/F28: verify selected-language planning, voice, captions, and output for both languages.
