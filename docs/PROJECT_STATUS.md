# Animarth — project status

Last updated: 4 December 2026 (Asia/Calcutta).

This is the current progress tracker. Update it as part of each implementation slice and whenever a decision, blocker or verification result changes. The [feature backlog](FEATURE_BACKLOG.md) defines scope, dependencies and completion criteria; the [implementation plan](IMPLEMENTATION_PLAN.md) defines delivery approach. This file owns current status and evidence, avoiding competing progress records.

Delivery/testing policy (owner instruction, 2 December 2026): group related features into useful browser-testable milestones without per-feature permission. The agent handles terminal commands, migrations and automated checks. The owner performs browser-only manual testing. Record owner acceptance separately from automated evidence.

## Current position

| Area | Current status |
| --- | --- |
| Phase | Owner confirmed hosted MP4 export and YouTube publishing |
| Working software | Local Next.js app with saved briefs, Gemini storyboard planning, and durable Workflow execution |
| Application features | F01–F04 and F07–F13 milestones accepted. F14–F17 in review |
| UI | Saved Hindi and English briefs, autosave, conflict review, recent revision history and read-only storyboard progress/results |
| Current work | Basic motion graphics restored for preview and new exports. YouTube channel connection, explicit upload approval and verified publication implemented. |
| Next implementation slice | Instagram account connection and Reels publication remain next. |
| Deployment | [Animarth on Vercel](https://animarth.vercel.app) uses Hobby, with Functions and the Sandbox renderer in Mumbai (`bom1`). Production uses the existing Atlas database and private R2 bucket |
| Hosted acceptance | Production and localhost Google callbacks verified. Owner confirmed hosted MP4 export works. Specific closed-tab and export-history scenarios remain unreported |
| Repository | GitHub `main` contains the deployed application and is linked to the Vercel project |

Generation comes first. Both Instagram and YouTube integrations remain required for full V1; completing generation alone is not the V1 finish line.

## Completed groundwork and evidence

| Item | Status | Evidence and limits |
| --- | --- | --- |
| Repository and configurable brand | Complete baseline | Animarth checkout and `src/config/brand.ts`; initial baseline commit `6d2d088` recorded in project history |
| Local sample | Accepted prototype | Owner accepted the approximately 42-second Hindi sample on 1 December 2026; [sample pipeline notes](SAMPLE_PIPELINE.md), `scripts/`, `sample/brief.json`, `src/video/`. Local media is ignored by Git |
| Planning, narration, captions, rendering proof | Demonstrated locally | Prototype uses Gemini `generateContent`, whole-script ElevenLabs synthesis/alignment and reusable Remotion layouts. Does not establish production Interactions API, per-scene reuse, English voice quality or hosted feasibility |
| Product and architecture documents | Baseline available | [PRD](PRD.md), [system design](SYSTEM_DESIGN.md), [DB design](DB_DESIGN.md), [API design](API_DESIGN.md). Contracts still need implementation validation |
| D01 dashboard and D02 brief/storyboard | Visual baseline accepted | Selected references in [UI handoff](UI_DESIGN.md); application font choice and working interactions remain pending |
| D03 preview/export/cleanup and D04 settings/publishing/mobile | Accepted with corrections | UI handoff UX01–UX13 remain open until implemented and verified; no more broad Stitch generation round is required |
| Progressive delivery plan | Documented | F01–F28 dependency order and acceptance criteria in the feature backlog |

Historical sample acceptance is not a fresh test run. Record new verification results below when work resumes.

## Feature tracker

Statuses: **Not started**, **In progress**, **Blocked**, **In review**, **Complete**, **Deferred**. Complete requires the backlog's acceptance evidence and applicable UI corrections; code written or a generated screen alone is insufficient. Use Blocked only for an actual impediment, with a blocker reference and unblock action.

| ID | Feature | Status | Next outcome / remaining work | Evidence |
| --- | --- | --- | --- | --- |
| F01 | Next.js shell and fonts | Complete | Owner accepted visual shell and typography on 2 December 2026 | [F01 evidence](F01_APP_SHELL.md) |
| F02 | Owner Google sign-in | Complete | Owner confirmed satisfaction with login and tested sign-out flows on 2 December 2026. No additional agent manual test claimed | [F02 evidence](F02_AUTHENTICATION.md) |
| F03 | Atlas/schema bootstrap | Complete | Owner reports browser flows working; agent applied/checked foundation migration without issues | [Evidence](F03_DATABASE_FOUNDATIONS.md) |
| F04 | Private R2 round trip | Complete | Live adapter check passed for upload, safe retry, changed-content rejection, presigned read and verified deletion. Browser CORS is planned with preview | `src/server/storage/r2.ts`, `npm run r2:check` |
| F05 | Persistent job status | In review | Planning jobs, deduplication, local Workflow execution and owner polling delivered. Automated dispatch reconciliation remains pending | [Evidence](F05_F09_F10_STORYBOARD_PLANNING.md) |
| F06 | Hosted sample render | In review | Two Mumbai Sandbox fixtures rendered within budget and private R2 downloads passed. Owner confirmed hosted export works. Closed-tab scenario remains unreported | [Evidence](F18_F19_LOCAL_EXPORT.md) |
| F07 | Create/list projects | Complete | Owner confirmed project draft milestone works in browser | [Evidence](F07_F08_PROJECT_DRAFTS.md) |
| F08 | Autosave/revision history | Complete for brief milestone | Owner confirmed browser milestone works. Full snapshot browsing/adoption remains planned | [Evidence](F07_F08_PROJECT_DRAFTS.md) |
| F09 | Gemini Interactions adapter | Complete | Owner confirmed live Flash-Lite generation for Hindi and English. Stateless request, validation, and usage capture checked against a fixture | [Evidence](F05_F09_F10_STORYBOARD_PLANNING.md) |
| F10 | Full storyboard generation | Complete | Owner reported completed storyboards on both existing briefs. Automated checks cover failure recovery and preservation of newer briefs | [Evidence](F05_F09_F10_STORYBOARD_PLANNING.md) |
| F11 | Scene editor/layout registry | Complete | Owner reports the editor milestone working. Existing reusable layouts and scene reordering delivered | [Evidence](F11_F12_F13_STORYBOARD_EDITOR.md) |
| F12 | Scene regeneration/proposals | Complete | Owner accepted the editor milestone. Alternatives apply only to their source version | [Evidence](F11_F12_F13_STORYBOARD_EDITOR.md) |
| F13 | Storyboard approval | Complete | Owner accepted the editor milestone. Approval binds the saved version and hash to its brief | [Evidence](F11_F12_F13_STORYBOARD_EDITOR.md) |
| F14 | Per-scene narration | In review | Durable audio, playback, and allowance checks. Owner feedback positive; playback details by language were not reported | [Evidence](F14_F16_NARRATION_REVIEW.md) |
| F15 | Audio reuse/pronunciation | In review | Spoken override changes only the affected clip. Owner browser test pending | [Evidence](F15_F17_ANIMATED_PREVIEW.md) |
| F16 | Captions/timing correction | In review | Saved text/timing corrections reuse audio. Owner browser test pending | [Evidence](F15_F17_ANIMATED_PREVIEW.md) |
| F17 | Narrated preview | In review | Preview supports eleven composed actions across rice, solar, flower harvest, grading, market delivery and cost comparisons. The owner can switch plans on an existing storyboard. Owner browser review of the new scenes is pending | [Evidence](F15_F17_ANIMATED_PREVIEW.md) |
| F18 | Approve/export | In review | Owner confirmed hosted MP4 export works. MP4 and automatic cover validated in automated checks. Cover selection remains pending | [Evidence](F18_F19_LOCAL_EXPORT.md) |
| F19 | Download/export history | In review | Retained export history with fresh, owner-scoped private R2 download links. Owner browser verification pending | [Evidence](F18_F19_LOCAL_EXPORT.md) |
| F20 | Recovery/cancellation safeguards | Not started | Safe retries and uncertain-outcome reconciliation; no active-export cancel UI | — |
| F21 | Personal usage | Not started | Real usage by unit, unknown/error states, no pricing/allowance product feature | — |
| F22 | Finish/clear media | Not started | Explicit saved-copy/publication checks, consumer protection, resumable deletion | — |
| F23 | Regenerate cleared project | Not started | Explicit new generation epoch; no claim of restoring deleted assets | — |
| F24 | Social connections | Partial | YouTube OAuth, verified channel identity, encrypted refresh token and active-upload guard implemented. Instagram pending. | Owner confirmed the live YouTube flow on 4 December 2026 |
| F25 | YouTube publication | In review | Owner approves export, channel, visibility, audience and disclosure. Worker resumes the remote upload and verifies processing, channel and visibility. | Simulated recovery passed. Owner confirmed live publishing after the 4 December worker fix. |
| F26 | Instagram publication | Not started | Container processing, explicit publish and verified link | — |
| F27 | Both destinations/recovery | Not started | Independent results, failed-destination retry, ambiguous-outcome reconciliation | — |
| F28 | V1 acceptance/operations | Not started | End-to-end language/access/media/recovery checks and operating instructions | — |

For active features, replace the broad next outcome with concrete remaining tasks and add source/test/demo references. Dependencies remain in the backlog. UI requirements and their feature mapping remain in [UI_DESIGN.md](UI_DESIGN.md); all UX01–UX13 are currently open for implementation verification.

## Open decisions and setup checks

These are not all questions for the owner now. Resolve each when its feature approaches, using available configuration and evidence first. Never record credential values here.

| ID | Decision/check | Status | Resolve by | Next action / responsible party |
| --- | --- | --- | --- | --- |
| O01 | Application font and final UI tokens | Accepted 2 December 2026 | F01 | Inter application font, Hindi Noto Sans Devanagari fallback and shared UI tokens accepted; video configuration unchanged |
| O02 | Google owner identity and OAuth configuration | Local login/sign-out accepted by owner | F02 | Required config present and owner reports working flows. Hosted callback/environment setup remains pending |
| O03 | Atlas connection/database and indexes | Verified | F03 | 0001 and 0002 applied/checked; live transaction tests passed; isolated test records removed |
| O04 | R2 bucket, credentials, CORS and lifecycle | Local private R2 verified | F22 | Same-origin preview streams audio without R2 browser CORS. Recheck lifecycle at media cleanup |
| O05 | Workflow/Sandbox availability and hosted resource limits | Feasibility unverified | F06 | Run bounded hosted proof after checking current included allowances; document results. Discuss paid alternatives if required |
| O06 | Gemini production model and Interactions contract | Live Hindi and English on Flash-Lite verified by owner | F09 | Default gemini-3.5-flash-lite. Gemini 3.8 Flash remains an explicit retry option |
| O07 | Production male voices for Hindi and English | George available; live scene quality pending | F14 | George defaults in both languages with optional per-language overrides |
| O08 | Optional audience field | Resolved | F07 | Audience optional, stored as empty string when omitted; follows approved brief UI |
| O09 | Social account eligibility, OAuth permissions and provider requirements | Setup unverified | Early check at F06; required for F24–F26 | Verify designated accounts, publication permissions, applicable disclosures/attribution. Owner supplies missing account setup |
| O10 | Periodic reconciliation hosting/scheduler | Feasibility unverified | F20 | Confirm availability/cost and durable recovery approach; recovery must not depend on an open browser |

## Settled decisions and deferred scope

| Topic | Decision |
| --- | --- |
| Product | Generic motion-graphics explainer platform; personal single-owner V1; Animarth branding configurable |
| Languages | Hindi default or English selected before creation; immutable thereafter, including drafts; English application controls |
| Video typography | Inter for English; Noto Sans Devanagari for Hindi; application typography is separate |
| Pipeline | Brief → Storyboard → Preview → Export → Publish; reusable extensible Remotion layouts and voiceovers |
| Stack | Next.js/React/Node.js/TypeScript, Better Auth Google sign-in, MongoDB Atlas, Vercel Workflows/hosting, private R2; hosted renderer still needs validation |
| Planning | Gemini Interactions API, structured JSON, initially `store:false`; MongoDB owns project revision history |
| Output | Portrait 1080 × 1920, 30 fps H.264/AAC MP4; target 30–60 seconds, maximum actual export 60 seconds |
| Storage | Explicit media cleanup after saved-copy confirmation or confirmed publication, subject to active-consumer protection; preserve text, metadata and links |
| Costs | Prefer included/free resources; discuss paid requirements before spending. Operational allowance checks remain necessary |
| Deferred | Pricing, billing and allowance-management UI, teams, broad business SaaS features; no V1 language switching, generated footage/avatar editor or free-form timeline |
| Still in V1 | Personal usage reporting, Instagram and YouTube publishing after generation works |

## Risks and blockers

No confirmed technical blocker is currently recorded. Pending setup is not a proven outage or unsupported capability.

| Risk | Consequence | Mitigation / closure evidence |
| --- | --- | --- |
| Hosted rendering unavailable or outside included resources | Infrastructure choice or spending discussion needed | F06 hosted proof before investing in the complete editor |
| API/model/voice or platform access differs from assumptions | Integration changes or unavailable publishing | Validate O06/O07/O09 at their gates; record actual outcomes |
| Hindi/English quality or actual duration fails review | Unusable narration/captions or blocked export | Representative language samples, measured durations, explicit human review |
| Duplicate external work or unsafe cleanup | Extra usage, duplicate posts or lost media | Idempotency, operation records, reconciliation, epoch/consumer protections and focused tests |

When blocked, add: blocker ID, affected features, observed evidence/date, attempted resolution, required next action and responsible party. Remove the “no confirmed blocker” statement when applicable.

## Verification and release evidence

| Scope | Evidence currently available | Remaining validation |
| --- | --- | --- |
| F03 database foundations | Automated typecheck, production build and 15 unit tests passed. No F03 live migration or manual testing performed by agent | Owner-run plan/apply/check and login regression; see F03 numbered scenarios |
| Local sample | Previously accepted local Hindi video and sample notes | Preserve sample commands as the app is introduced; rerun relevant checks after changes |
| Static designs | Reviewed Stitch references and correction checklist | Responsive implemented UI, accessibility and real interactions |
| Local application shell | Production build, typecheck, browser checks and screenshots; see F01 evidence | Owner visual/font review, then auth/persistence/integrations |
| Hosted app through Preview | Production build Ready. Production and localhost callbacks are registered in Google Cloud. Automated HTTP checks passed for the sign-in page, private page redirect, private API rejection, and exact production callback in the Google sign-in request. Hosted auth initialized against Atlas and verified the auth indexes. All 22 local automated tests passed | Owner browser test of Google sign-in, storyboard planning, narration and captions, and animated Preview. No provider generation was run for deployment verification |
| This tracker | Documentation-only change | No application test or deployment implied |

For each implementation verification, record date, feature ID, command/scenario, result, environment (local/mocked/live/hosted), and evidence path or commit. Distinguish checks not run from passed checks. Keep media, secrets, tokens and signed URLs out of Git and this tracker. Do not close a feature while required checks or UX corrections remain unresolved.

## Next actions

1. The owner signs in at the production URL and completes a brief through animated Preview. Check storyboard generation, narration playback and caption sync.
2. Export the approved Preview, close and reopen the tab, then check the MP4, cover, and same-input export reuse.
3. Record owner acceptance and verification evidence as each slice completes. Both social integrations remain in V1.

## Change log

| Date | Change | Result / follow-up |
| --- | --- | --- |
| 3 December 2026 | Owner reported that MP4 export works on the deployed Vercel app | Owner-reported acceptance of hosted export. Closed-tab, cover download, and same-input history checks were not individually reported |
| 3 December 2026 | Added five composed actions for agriculture and budget explainers | The saved marigold storyboard used four diagram plans. New actions are available in the planner, editor, preview and export. Existing projects can select the new actions through the storyboard editor |
| 3 December 2026 | Added hosted MP4 export on Vercel Hobby | Mumbai Sandbox rendered a 59.3-second fixture in 152 seconds. Private R2 downloads and build trace verified. Deployed Workflow awaits owner browser acceptance |
| 3 December 2026 | Pinned Vercel Functions to Mumbai to match ShaadiSorted | Production deployment and the live sign-in response confirmed `bom1`. Auth initialized against Atlas and unauthenticated requests to the projects API returned 401. Atlas region remains unconfirmed |
| 3 December 2026 | Deployed the owner-only Animarth workspace to Vercel through animated Preview | Production build and unauthenticated checks passed. Verified the saved production Google callback. Owner sign-in and the generation flow await browser acceptance. MP4 rendering stays local |
| 2 December 2026 | Owner accepted F02 and took ownership of manual testing; F03 implemented | Shared DB/migration/repository foundations; typecheck and 15 unit tests pass. Manual scenarios supplied; no F03 Atlas migration or manual test run by agent |
| 2 December 2026 | Owner accepted F01; implemented F02 | Google/Atlas setup checked; 7 unit tests and 4 browser tests pass, 2 authenticated shell tests intentionally skipped without a live session. Awaiting owner consent/session verification; no deployment or commit |
| 2 December 2026 | Built F01 after owner implementation go-ahead | Next.js shell, responsive routes, local fonts and workflow guide; automated/browser/sample checks recorded in F01 evidence. Visual acceptance pending; no deployment, provider generation or commit |
| 2 December 2026 | Created current-status tracker from existing project evidence | Recorded accepted prototype/design groundwork, all 28 pending features, open checks and delivery gates; no application implementation started |

Keep newest entries first. When a decision is resolved, record its outcome/date here and update the relevant authoritative design contract. Keep detailed acceptance scope in the backlog and design docs rather than duplicating it in the log.

### Editorial reference cut (3 December 2026)

The local reference uses two generated editorial photographs, slow camera moves, Hindi captions and three previously generated voice clips. The sample director in `scripts/render-reference.ts` selects the imagery and anchors each metric to the stored character alignment. The composition in `src/video/reference-index.tsx` takes timed shots and audio tracks as data. Production Gemini planning, asset acquisition and project preview integration are subsequent milestones.

Local inputs under `artifacts/reference/media/` are `field.png`, `market.png` and three numbered MP3/alignment JSON pairs (0–2). The script renders the reference and cover under `artifacts/reference/`. Inputs and outputs stay outside Git. Owner reported the reference looks better and requested support for more detailed stories.

### Uploaded visuals through export (3 December 2026)

- A saved brief accepts up to eight still images, each up to 4 MB. The owner-only upload normalizes JPEG, PNG and WebP to private JPEG objects in R2. Project metadata holds the image ID, name and dimensions.
- The planner sends labeled image thumbnails to Gemini alongside the brief. A scene can contain up to four ordered shots with image IDs, narration cues, camera zoom and normalized points. Each shot supports framing, region highlight, region reveal or a traced path. Projects without uploads retain the previous visual flow.
- The approved storyboard supplies the initial shots. Preview edits are versioned separately from narration on the project and checked for conflicting saves. Each accepted export snapshots the reviewed shots and assets; both local and hosted workers stage unique image files. New clips retain word timings; older clips estimate cue positions within caption groups. Missing cues use a spaced cut.
- Verification: 26 automated tests passed. The production worker rendered a local four-effect 1080×1920 MP4 fixture, the two-topic planner contract passed with a mocked provider, and the production build included the worker sources. No live AI calls were made for these checks.
- Owner browser checks: upload a photo and plan before generating; inspect storyboard shot thumbnails; approve and narrate; edit a route point under Preview; save and reload; export and compare the placement against preview. Repeat with another topic and confirm an existing project still plays. Live AI selection quality, mobile usability and hosted image-based export await owner acceptance.

### Text-only illustrated previews (3 December 2026)

An approved, narrated storyboard now offers **Generate illustrated preview** for scenes without image shots. The app makes one Gemini text-art request per missing scene, drawing a layered editorial scene from the brief, source notes, narration and visual direction. Layers can appear, disappear or trace as playback progresses. Where Gemini requests a documentary photograph, Animarth searches Wikimedia Commons and can use a matching public-domain or CC0 image. The generated illustration remains available when photo sourcing is unsuccessful. A photo's source link is retained in the visual library.

Art is attached to the reviewed version separately from narration. A project-scoped lease guards concurrent requests, and each completed scene is saved. Keep Preview open for the sequence; reopening it resumes from the remaining scenes. Export snapshots the same drawing data and images shown in playback.

Automated evidence includes 28 passing tests, a mocked zero-upload upgrade and reuse check, production compilation and a playable local MP4 fixture from the export worker. This evidence covers the pipeline; the actual Kailasa artwork, subject accuracy and hosted visual match await owner review. Owner test on the existing project: Preview → Generate illustrated preview → play → export and compare.

### Basic animation and YouTube publication

The owner deferred visual-quality work. The visible workflow now uses the storyboard’s basic motion plan for preview and new MP4s, even when an older project has saved artwork or image shots. Existing exports remain available by export ID. No illustration request runs when opening Preview.

The Publish tab unlocks after a completed MP4. Each upload has its own approval bound to the exact export, YouTube channel, metadata, audience and visibility. Refresh tokens and resumable upload session URLs are encrypted. The worker checks remote processing and visibility before marking the upload published. Removing a channel from Settings clears its local publishing credential; Google account grants are managed separately. Live publication requires owner approval in the app.

**Owner setup and browser acceptance**

1. Enable YouTube Data API v3 in the Animarth Google Cloud project. Add https://animarth.vercel.app/api/connections/youtube/callback to the existing web client’s authorized redirect URIs. For localhost testing also add http://localhost:3000/api/connections/youtube/callback. Use the existing Google test account with a YouTube channel. The requested publishing scopes are youtube.upload and youtube.readonly.
2. Connect the channel in Settings. Confirm the channel name. Open an existing illustrated project, load the basic preview and approve a fresh MP4 export.
3. Open Publish, select and review that exact export, choose private, review the title/attribution, audience and disclosure, and approve. Compare the verified YouTube link and visibility with YouTube Studio.
4. Returning to Publish should show the same video for that export. A queued approval can be cancelled before the worker starts sending media.

Automated evidence: 30 tests, production build, and simulated upload recovery after a lost acknowledgement. Live channel consent, media processing and verified private playback await owner testing. Instagram connection and Reels publication remain pending.

### YouTube worker registration fix (4 December 2026)

Production logs showed that the publishing workflow ran but could not find the upload step. The build discovered the workflow and skipped the inline step directive. The step now uses the multiline form and appears in the generated registration module and workflow manifest. Publish polls the upload record while a job is active and loads the connected account separately. All 30 tests passed.

The owner reported that YouTube publishing worked after the 4 December release.
