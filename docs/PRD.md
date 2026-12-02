# Animarth — V1 PRD

Status: Draft for implementation planning\
Last updated: 1 December 2026

Technical architecture: [System design](SYSTEM_DESIGN.md)

Implementation contracts: [Database design](DB_DESIGN.md) · [API design](API_DESIGN.md). The first local sample was accepted on 1 December 2026; see [sample findings](SAMPLE_PIPELINE.md).

## 1. Product and audience

Confirmed refinement: Animarth is a general-purpose AI motion-graphics video platform across subjects. Agriculture is a validation sample, not the application identity or default navigation. Use Inter for English video text and Noto Sans Devanagari for Hindi video text/captions. Application typography remains open for design review. Application planning will use Gemini Interactions API; the current prototype migration remains pending. These changes do not broaden V1 into avatars, generated footage, teams or billing.

The working product name is **Animarth**. Branding must be centrally configurable so the name can change later with minimal effort. Name, domain, social-handle, and trademark availability remain unchecked.

V1 is a private application for the owner's personal use. It turns a prompt or pasted notes into a 30–60 second Hindi or English motion-graphics explainer with a male voiceover and synchronized captions.

The workflow supports educational subjects broadly. Agriculture in India is the initial content focus. Crop, region, growth stage, and advisory date can be supplied in the brief.

The owner reviews the storyboard, generates a preview, makes corrections, exports an MP4, and publishes it. V1 is delivered in two phases: video generation first, followed by direct Instagram and YouTube publishing integrations. Pricing, subscriptions, checkout, and export allowances are deferred beyond V1.

## 2. Scope and selected stack

### Configurable branding

- Define the display name, optional tagline, logo asset references, and public site URL in one typed application configuration module.
- Use that configuration for dashboard branding, page titles and metadata, sign-in screens, generated download filename prefixes, and any app branding included in video exports.
- Keep technical identifiers, database collections, storage object keys, API routes, and saved scene data independent of the display name.
- Render any optional video branding from the approved project version's branding snapshot so a later rename does not change an in-progress export.
- A name change must require editing the central configuration, with a rebuild or deployment where necessary. Existing projects and media must remain accessible without a database migration.
- Verify that changing the configured name updates all app-owned branding surfaces. External account names, domains, and provider console settings require their own updates when applicable.

### Technology and output decisions

| Area | Decision |
| --- | --- |
| Language | Hindi or English narration, captions, and on-screen text; one selected language per video |
| Voice | George accepted for the initial Hindi sample; configurable initial app voice. |
| Planning | Gemini API. Recommended baseline `gemini-3.8-flash`. |
| Narration | ElevenLabs API. Recommended baseline `eleven_multilingual_v2`. |
| Animation | Remotion with reusable animated components |
| Frontend | React through Next.js, with TypeScript selected |
| Backend | Node.js through Next.js server routes |
| App hosting | Vercel |
| Render execution | Vercel Sandbox recommended, subject to prototype validation |
| Media storage | Cloudflare R2, temporary private assets |
| Database | MongoDB Atlas for project data, job state, asset references, and post links |
| Authentication | Better Auth with MongoDB adapter and owner-only access |
| Durable execution | Vercel Workflows with Workflow SDK, initially on Hobby; MongoDB stores application job records |
| Access | One authorized owner account |
| Output | Vertical 9:16 H.264/AAC MP4 with captions, 1080 × 1920, 30 fps |
| Duration | Target 30–60 seconds; implementation default maximum 60 seconds for export, centrally configurable. |
| Publishing | Phase 1 supports download and manual upload. Phase 2 adds direct Instagram Reels and YouTube publishing within V1. |
| Billing | Deferred beyond V1 |

The first prototype topic is **फसल चक्र क्या है?**, approved by the owner. Use a short reviewed reference passage for its factual content. Start with available free allowances. Discuss any paid plan, credit purchase, or expected overage with the owner before incurring it. Google single sign-on through Better Auth is confirmed and restricted to the owner's account.

Model defaults, theme presets, render execution, and cleanup details are implementation recommendations. Account availability and sample quality must be verified before finalizing them.

## 3. Core workflow

Brief → Gemini storyboard → Review → ElevenLabs narration → Remotion preview → Approve → Export → Publish or save → Clear temporary media

| Stage | Saved output |
| --- | --- |
| Brief | Topic, audience, takeaway, notes, agriculture context |
| Planning | Validated editable scenes |
| Review | Revised project version |
| Narration | Scene audio and caption timing |
| Preview | Composition associated with a project version |
| Export | Render job and validated MP4 |
| Direct publishing, phase 2 | Per-destination job, remote upload/post ID, processing status, and published URL |
| Completion | Download information and optional post links |
| Cleanup | Asset-deletion status and retained project metadata |

Background operations persist independently of the browser session. MongoDB records job state so the application can recover after an interrupted request.

### V1 delivery phases

1. **Generation pipeline.** Complete the brief, storyboard, selected-language narration, motion graphics, preview, export, download, and owner-confirmed cleanup workflow. Validate an end-to-end video before beginning publishing integration work.
2. **Publishing integrations.** Add account connections, destination-specific post details, explicit publishing approval, uploads, processing status, retries, and saved post links for Instagram and YouTube.

Full V1 completion requires both phases. Manual download remains available after integrations are added.

## 4. Features and acceptance criteria

### 4.1 Projects and drafts

- Support sign-in restricted to the owner.
- Create and rename projects.
- Autosave briefs and storyboard edits with save-status feedback.
- List title, updated time, generation status, and media availability.
- Resume saved drafts after signing back in.
- Preserve previous successful media during regeneration until replacement succeeds or cleanup is confirmed.

Statuses include draft, planning, storyboard ready, narrating, preview ready, exporting, export ready, needs attention, clearing media, and media cleared.

Acceptance criteria:

- Closing the page preserves saved work.
- Unauthorized requests cannot access project data or assets.
- Failed generation preserves the previous draft and exposes retry.

### 4.2 Video brief

| Field | Requirement |
| --- | --- |
| Topic or instruction | Required |
| Intended audience | Required |
| Main takeaway | Optional, proposed by AI if omitted |
| Source notes | Optional pasted reference text |
| Project title | Optional, generated if omitted |
| Crop, location, growth stage, advisory date | Optional agriculture context |

Display the selected video language and target duration before generation. Preserve original notes for review. Allow brief editing and explain when regeneration will replace the storyboard. Keep the existing storyboard until replacement succeeds.

Acceptance criteria:

- Both prompt-only and source-based workflows produce editable drafts.
- Supplied context appears in the script where relevant.
- Failed regeneration retains existing work.

### 4.3 Gemini script and storyboard

- Generate a clear opening, explanation, and takeaway.
- Offer two concise opening hooks for the owner to select.
- Write conversational Hindi or English matching the selected output language and audience.
- Use supplied notes as the factual basis and flag factual additions for review.
- Show source notes beside the storyboard.
- Allow edits to narration, on-screen text, and visual descriptions.
- Reorder scenes and regenerate individual scenes while preserving other edits.
- Estimate duration and identify narration that exceeds the target.
- Validate structured output before accepting it.

Each scene stores a stable ID, order, narration, optional spoken-text override, on-screen text, layout, visual description, visual elements, animation sequence, source references, review flags, estimated duration, and actual duration once audio exists.

Gemini selects supported layouts and populates their parameters. Application-owned Remotion components determine rendering behaviour. Validate layout names, text lengths, required fields, IDs, and order.

Acceptance criteria:

- One scene can be regenerated without changing other scenes.
- The owner can correct a term directly.
- Invalid or overly long output produces an actionable message.
- Storyboards remain editable after preview generation.

### 4.4 Motion graphics and theme presets

V1 uses reusable layouts. The architecture must support adding layouts and richer animation capabilities incrementally.

Three shared layouts form the initial component library:

| Layout | Behaviour |
| --- | --- |
| Text highlights | Reveal phrases and emphasize key terms |
| Step-by-step cards | Reveal ordered steps with connecting arrows |
| Labeled diagrams | Reveal shapes, labels, and relationships |

Recommended presets:

| Video theme | Visual treatment |
| --- | --- |
| Crops, soil, seasonal farming | Cream, leaf green, earth brown, flat crop illustrations, process diagrams |
| Weather and timely advisories | Navy, white, amber, date/location cards, weather icons, highlighted steps |
| Scientific explanations | White and blue, progressive diagrams, arrows and labels |
| Comparisons and common mistakes | Paired cards, explicit labels, restrained orange and teal accents |

Gemini recommends a preset and the owner can override it. Keep the selected treatment consistent within each video. Presets reuse the same component library.

- Use a legible Devanagari font such as Noto Sans Devanagari.
- Keep text short, large, and readable in a phone-sized preview.
- Reserve space for captions and social-platform interface overlays.
- Prevent overflowing labels, overlapping elements, and clipping.
- Synchronize reveals and emphasis with narration.
- Offer a simpler supported visual when a scene exceeds available layouts.
- Use the same composition data for preview and export.

Acceptance criteria:

- Visuals explain the narration accurately.
- Hindi text and captions remain readable.
- A visual-description edit can refresh the scene.
- Invalid layouts are caught before final export.

### 4.5 ElevenLabs narration and captions

Recommended baseline is `eleven_multilingual_v2`, which explicitly supports Hindi and is documented as the timestamp endpoint's default. It is a baseline for consistent explanatory delivery. Audition male voices accessible through the account before choosing a voice ID.

- Generate audio per scene.
- Obtain audio and alignment through the speech-with-timestamps endpoint.
- Validate Hindi timestamp output and group it into readable captions.
- Provide scene-level audio playback.
- Support pronunciation corrections through available model controls or a spoken-text override.
- Keep visible captions consistent with intended written wording when spoken overrides are used.
- Set actual scene duration from generated audio.
- Refresh audio, captions, and timing after narration edits.
- Reuse valid unchanged scene audio.
- Preserve earlier successful audio when a replacement fails.

Acceptance criteria:

- Pronunciation changes are audible.
- Captions and visuals stay synchronized after edits.
- Narration has no clipped endings.
- The selected voice passes tests for Hindi, crop names, place names, numbers, and units.

ElevenLabs free-plan publication requires attribution in the title under its current terms. API access to Voice Library voices is restricted on Free. Select a usable voice and account plan during setup. Monetized or promotional publishing requires revisiting commercial rights.

### 4.6 Preview and approval

- Provide play, pause, seeking, and actual runtime.
- Mark the preview outdated when draft edits invalidate it.
- Require a current preview before export.
- Bind export approval to the exact project version shown.
- Include supplied source, location, and date information for agricultural advisories in a readable form.
- Allow draft edits while an export proceeds against stable approved inputs.

Acceptance criteria:

- Preview freshness is visible.
- Export matches the approved version.
- Concurrent edits do not alter an active render.

### 4.7 Rendering and download

- Host the Next.js dashboard and Node.js API routes on Vercel.
- Prototype Remotion background rendering in Vercel Sandbox.
- Validate Sandbox account access, runtime limits, resource requirements, and costs.
- Store job state in MongoDB and reconcile incomplete jobs after interrupted callbacks.
- Adapt the Remotion Vercel integration to upload media to R2.
- Use short-lived authorized access for rendering and downloads.
- Display queued, rendering, completed, and failed states with progress when available.
- Keep rendering independent of the browser session.
- Prevent duplicate jobs for repeated requests on the same project version.
- Validate the completed MP4 before recording success.
- Allow retries and download of retained exports.

Acceptance criteria:

- MP4 output plays with synchronized audio and graphics.
- An export remains available after signing back in until cleanup.
- Failed rendering preserves the draft and permits retry.
- Duplicate requests return the existing job or output.

### 4.8 Personal consumption tracking

- Record Gemini token usage, ElevenLabs generation usage, render duration, errors, and retries.
- Estimate cost where provider rates are known.
- Apply bounded retries and respect provider quotas.
- Display actionable provider quota or insufficient-credit errors.
- Preserve drafts when a provider limit is reached.

Pricing, subscriptions, checkout, credits, and export allowance administration are deferred beyond V1.

### 4.9 Media retention and cleanup

R2 holds temporary audio, previews, and final videos. MongoDB retains scripts, scene plans, source notes, model settings, job history, consumption records, and optional post links.

- In phase 1, after manually publishing or verifying a local copy, the owner can select **Finish and clear media**. In phase 2, offer this action after all selected publishing destinations have confirmed successful completion.
- Explain that this removes cloud audio, previews, and MP4 files. Future editing requires regeneration and may incur fresh API costs. Regenerated output may differ.
- A successful render or a download-button click alone does not prove a usable copy was retained.
- Save the owner's completion confirmation and optional published URL before queuing cleanup.
- Delete project-specific assets after dependent jobs complete. Prevent new jobs from acquiring assets being deleted.
- Keep source media available while any selected platform upload, processing operation, or retry is pending. If one destination succeeds and another fails, retain media for the failed destination. The owner can explicitly abandon that destination before cleanup.
- Handle partial deletion with safe retries. Mark cleanup complete only after all targeted assets are removed.
- Show metadata-only projects clearly and provide a regenerate action.
- Clean sandbox scratch files and temporary resources as part of job cleanup.
- Use R2 lifecycle expiration on a dedicated disposable prefix for abandoned upload fragments and intermediates. Active draft media uses explicit application-driven cleanup.

Acceptance criteria:

- Confirmed cleanup removes the project's stored media and retains metadata.
- Interrupted cleanup resumes safely.
- Active jobs are protected from premature deletion.
- Cleared projects no longer show working preview or download actions until regeneration.

### 4.10 Instagram and YouTube publishing — V1 phase 2

- Connect the owner's Instagram and YouTube accounts using each platform's supported authorization flow.
- Verify account eligibility, permissions, application access requirements, and supported media settings during integration setup.
- Store credentials securely server-side, support disconnect and reconnect, and expose connection status.
- Select Instagram, YouTube, or both for a completed export.
- Review destination account, approved video version, title or caption, and applicable visibility and audience settings before explicitly selecting Publish.
- Validate destination-specific metadata and media requirements before upload.
- Run publishing as background jobs with independent state for each destination.
- Show queued, uploading, processing, published, failed, and reconnect-required states.
- Save remote upload/container/post IDs as soon as available. Record confirmed post URLs in MongoDB.
- Reconcile uncertain outcomes before retrying so timeouts and repeated clicks do not create duplicate posts.
- Retry a failed destination independently while preserving successful destination records.
- Preserve R2 media until platform processing and all selected publishing jobs have completed or been explicitly abandoned.
- Keep manual MP4 downloads available as a recovery option.

Acceptance criteria:

- The owner can connect each account and publish an approved video to each platform from the app.
- Publishing to both destinations reports separate outcomes and retains both successful links.
- Expired authorization prompts reconnect while preserving the export.
- Repeated requests and timeout recovery avoid duplicate posts.
- Partial publishing failure preserves media for retry and blocks premature cleanup.
- Confirmed publication is distinguished from upload acceptance and processing-in-progress.

## 5. Versioning and invalidation

Store successful stage outputs with their source version and save model and voice IDs with each generation.

### Extensible layout architecture

- Give each layout a stable identifier and version. Save both with each scene.
- Maintain a layout registry containing the React component, its parameter schema, defaults, supported capabilities, and a description Gemini can use when selecting it.
- Build Gemini's available-layout instructions from this registry so newly registered layouts become available to planning through the same mechanism.
- Validate scene parameters against the selected layout's schema before preview or export.
- Keep scene content, theme settings, audio timing, and layout parameters as distinct fields in the project data.
- Provide shared Hindi text, caption, timing, and transition components that new layouts can reuse.
- Keep the renderer and narration pipeline independent of individual layout implementations.
- Preserve old layout versions or provide explicit migrations when schemas change. Saved projects must continue to preview and render correctly.
- A new layout should require a component, schema, and registry entry, with corresponding editor support when it introduces new parameter types. It should integrate with the existing generation, preview, export, and publishing flow.
- Validate this architecture by adding a fourth layout during development and confirming an earlier saved project still renders correctly.

More flexible compositions can be introduced through new layout types and versioned scene-schema changes as requirements develop.

### Changes that invalidate generated assets

| Change | Refresh |
| --- | --- |
| Narration or pronunciation | Scene audio, caption timing, duration, preview |
| On-screen text | Graphics and preview |
| Visual description | Gemini visual plan for that scene and preview |
| Scene order | Combined timeline and preview |
| Caption text | Caption presentation and preview |

Update downstream timeline offsets when duration changes. Preserve previous assets until replacements succeed or cleanup is confirmed.

## 6. Recovery and security

| Failure | Response |
| --- | --- |
| Invalid Gemini response | Preserve draft, validate or retry with bounded attempts |
| One scene's narration fails | Retain other audio and retry the affected scene |
| Text exceeds layout | Identify scene and request or propose a shorter version |
| Narration exceeds target | Show runtime and help shorten the script |
| Preview stale | Mark it and offer refresh |
| Render fails | Preserve approved inputs and allow retry |
| Provider limit reached | Explain the limit and retain work |
| Autosave fails | Show unsaved state and retain edits for retry |
| Cleanup interrupted | Resume safe deletion and retain metadata |
| One publishing destination fails | Preserve successful posts and retry the failed destination |
| Authorization expires | Request reconnect and preserve media and job state |
| Publishing response times out | Reconcile remote status before retrying |

Enforce owner authentication on every project, media, job, and cleanup operation. Keep credentials server-side and R2 objects private. Reuse MongoDB connections across requests. Validate all scene parameters before rendering. Record diagnostic errors without exposing secrets.

## 7. Publishing preparation and reach

V1 produces video Reels/Shorts with editable titles in the selected video language, post captions, relevant topic tags, and a cover frame selected from the composition. Static-image carousels remain a future format. Phase 1 uses manual upload. Phase 2 adds Instagram and YouTube publishing within V1, with metadata and cover handling adapted to each platform's supported capabilities.

- Start with the viewer's question or a useful result in the opening scene.
- Explain one central idea and deliver its answer clearly.
- Use natural Hindi and familiar regional terms.
- Publish seasonal content while the advice is timely. Show date and location when relevant.
- Use original compositions and accurate, source-backed explanations.
- Keep narration clear and captions legible beneath platform overlays.
- Use descriptive titles and relevant search terms naturally.
- End with an optional useful question or invitation to save/share.
- Review performance manually in platform analytics. Record post URLs in the project.

Track viewed-versus-swiped, average watch time, audience retention, shares, and saves where the platform exposes them. Compare similar topics and lengths. Treat hooks, pacing, and publication timing as experiments. Recommendations depend on viewer response, interest, and competition.

## 8. Success metrics

| Metric | Purpose |
| --- | --- |
| Brief-to-export completion | Workflow usability |
| Time to first successful export | Effort and latency |
| Scene edits and narration regenerations | Draft and pronunciation quality |
| Export success rate | Reliability |
| Cost per finished video | Personal spending visibility |
| Videos actually posted | Output usefulness |
| Publishing success by destination | Integration reliability |
| Watch time and retention | Viewer engagement |
| Cleanup completion | Temporary storage stays manageable |

Proposed performance targets are a storyboard within one minute and preview within five minutes under normal load. Validate them with the actual providers and render environment.

## 9. Release acceptance tests

### Phase 1 — generation milestone

1. Sign in as the owner and create a project.
2. Paste an advisory and provide audience and location context.
3. Generate a Gemini storyboard in the selected language and choose a hook and visual preset.
4. Correct a factual statement and one pronunciation.
5. Generate male narration in the selected language and a synchronized Remotion preview.
6. Revise one scene and refresh its affected assets.
7. Approve and export the exact version reviewed.
8. Leave during rendering, then return and download a playable MP4.
9. Manually publish or verify a local copy.
10. Confirm completion and clear cloud media.
11. Reopen the project and see metadata and post links with media marked cleared.

Also verify unauthorized access rejection, retry behaviour, duplicate-job prevention, editing during rendering, and cleanup with active jobs or partial deletion failures.

### Phase 2 — full V1 release

1. Connect the owner's Instagram and YouTube accounts.
2. Select a completed video and review posting details for both destinations.
3. Explicitly publish the approved export.
4. Observe independent upload and processing states until both posts are confirmed.
5. Open the recorded platform links and verify the published videos.
6. Verify reconnect, duplicate-request, uncertain-timeout, and partial-failure recovery.
7. Confirm media cleanup after all selected destinations complete, retaining project metadata and post links.

## 10. Remaining decisions and prototype checks

| Item | Current position |
| --- | --- |
| Language and voice gender | Hindi or English per video; male narration |
| Exact voice ID | George accepted for the first sample; retain configurable voice selection and test broader Hindi vocabulary |
| Planning model | Gemini 3.8 Flash recommended, verify account access and structured output quality |
| Narration model | Eleven Multilingual v2 recommended, verify pronunciation and alignment |
| Visual presets | Agriculture sample accepted; remaining presets need representative review |
| Duration and resolution | Target 30–60 seconds; selected 1080 × 1920, 30 fps H.264/AAC MP4 |
| App, database, storage, hosting | Next.js/React, Node.js, MongoDB, R2, Vercel selected |
| Render compute | Vercel Sandbox recommended, validate actual render and cost |
| MongoDB hosting | Atlas selected; choose tier and region during setup |
| Authentication | Better Auth with Google sign-in selected, restricted to the owner |
| Durable jobs | Vercel Workflows selected; validate deployment and measure consumption on Hobby |
| Cleanup trigger | Owner confirms posted or saved, then media is deleted, proposed |
| Publishing delivery | Instagram and YouTube integrations follow generation and are required for full V1 |
| Platform setup | Verify owner account eligibility, authorization, app access, and upload requirements in phase 2 |
| Pricing and allowances | Deferred beyond V1 |
| Provider licenses | Verify chosen voice access and personal publishing attribution during setup |

## 11. Research references

Reviewed on 30 November 2026. Provider availability, quotas, and terms require account-level confirmation during setup.

- [Gemini model catalogue](https://ai.google.dev/gemini-api/docs/models)
- [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash)
- [Gemini pricing and data handling](https://ai.google.dev/gemini-api/docs/pricing)
- [ElevenLabs models](https://elevenlabs.io/docs/overview/models)
- [ElevenLabs speech with timestamps](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)
- [ElevenLabs publishing terms](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)
- [ElevenLabs API plan and voice access](https://elevenlabs.io/pricing/api)
- [Remotion on Vercel](https://www.remotion.dev/docs/vercel)
- [Remotion licensing](https://www.remotion.dev/pricing)
- [Vercel plans and Sandbox usage](https://vercel.com/pricing)
- [R2 lifecycle rules](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)
- [YouTube Shorts discovery](https://support.google.com/youtube/answer/11914225)
- [YouTube Shorts analytics](https://support.google.com/youtube/answer/12942217)
- [Instagram creator best practices](https://about.fb.com/news/2024/10/best-practices-education-hub-creators-instagram/)

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

Acceptance: both languages work end to end. Saves, scene regeneration, revision adoption, cleanup, and media regeneration preserve language. Reject changes without creating revisions or starting provider work.
