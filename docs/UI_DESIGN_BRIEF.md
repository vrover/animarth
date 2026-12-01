# Animarth — Stitch UI design brief

Status: Ready to use in Stitch; no screens generated or approved yet\
Date: 1 December 2026

Related: [Implementation plan](IMPLEMENTATION_PLAN.md) · [API contracts](API_DESIGN.md).

## Product and audience

Design a private, single-owner workspace called **Animarth** for creating short educational motion-graphics videos. It supports broad educational subjects; Indian agriculture is the first example. Video output is Hindi narration with Devanagari captions, portrait 9:16. App name/logo must remain configurable.

The owner has approved a 42-second crop-rotation sample using reusable animated layouts and a male voice. This is an editing and production workspace, not a marketing landing page, team collaboration app or billing product.

## Suggested visual direction

Calm, practical creator workspace. Light neutral surfaces, restrained green accent, clear hierarchy, readable forms and generous space around the video preview. Use a legible UI font and Noto Sans Devanagari for Hindi content. English controls with Hindi sample content are the proposed starting point; confirm in review.

The video itself may use forest green, cream and ochre. Keep the app chrome distinct enough that multiple video themes work naturally. Avoid excessive gradients, decorative charts, fake statistics, tiny text or giant empty dashboard panels.

Desktop is the main editing surface. Also show how the workflow adapts to mobile: stacked editor/preview tabs, visible save/job state, and accessible primary actions.

## Navigation and key journey

Main navigation: Projects, Usage, Settings. Connections can live under Settings until phase-2 publishing is enabled. No teams, subscriptions or plan upgrades.

Within a project: Brief → Storyboard → Preview → Export → Publish / Finish. Show the current step, save status, current version and active operation. Returning to an earlier step should preserve edits and explain which output becomes outdated.

The owner reviews the storyboard before narration, the preview before export, and destination details before publication. Downloading does not automatically delete media. “Finish and clear media” is an explicit action with a clear consequence.

## Screens to design

| Priority | Screen | Required content |
| --- | --- | --- |
| First | Projects dashboard | Existing projects, title, last activity, stage/media status, new-project action; empty state |
| First | Storyboard workspace | Scene list/order, selected-scene title/narration/visual controls, source references, theme, save status, regenerate-scene action, approve-storyboard action |
| Next | New project / brief | Topic, audience, takeaway, pasted sources, optional agriculture context, target duration and Hindi language |
| Next | Preview workspace | Large 9:16 Player, play/seek, actual duration, captions, scene corrections, stale-preview warning and approve-export action |
| Next | Export result | Rendering progress, completed output, download/cover, source version and retry/error state |
| Next | Finish / clear media | Explicit local-copy/publishing confirmation, regeneration warning, blockers and cleared state |
| Next | Settings / sign-in | Owner Google sign-in, voice/model defaults, connection status; never show API secrets in designs |
| Next | Usage | Provider consumption by meaningful units, estimates versus unknown values; no customer billing balance |
| Phase 2 | Publish review | Export version, account selection, per-platform metadata, visibility/audience/disclosure controls and explicit Publish |
| Phase 2 | Publishing status | Independent Instagram/YouTube progress, confirmed links, partial failure, reconnect/reconcile actions |

Avoid showing all advanced fields at once. Agriculture context and provider settings can be expandable. Keep the main next action obvious without hiding consequential review steps.

## States that must be designed

- No projects; no storyboard; initial generation in progress.
- Unsaved edits, saved state, conflicting save from another tab.
- Provider quota exhausted or selected voice unavailable; preserve the draft.
- New edits while a previous version is generating; generated result offered as a proposal.
- Preview outdated; duration exceeds export limit; unclear caption alignment requiring correction.
- Export queued/running/ready/failed/cancellation pending.
- Cleared media with metadata retained and a regenerate action.
- Cleanup waiting for an active job or platform processing.
- One publishing destination succeeds while the other fails.
- Uncertain publication result with reconciliation instead of a misleading Retry button.

Use plain-language explanations. Keep database IDs, media epochs, fences, provider payloads and other implementation details out of the primary UI. A readable version number is useful; raw hashes are not.

## Sample content

Project: **फसल चक्र क्या है?**\
Audience: Hindi-speaking viewers learning basic farming concepts\
Duration: approximately 42 seconds\
Voice: George, Hindi output

Scene headings:

1. हर मौसम एक ही फसल?
2. एक खेत, बदलती फसलें
3. दलहनी फसलें क्यों?
4. फसल बदलने के फायदे
5. हर खेत की ज़रूरत अलग

Use this content for realistic Hindi line wrapping. Do not invent performance statistics, subscriber counts or a successful social connection.

## Starter prompt for Stitch

> Design the desktop Projects dashboard and Storyboard editor for Animarth, a private single-owner AI educational-video production app. It turns a brief into an editable Hindi storyboard, male Hindi narration, animated reusable Remotion layouts, preview and MP4 export. Social publishing follows later. Use English interface labels and realistic Hindi scene content about “फसल चक्र क्या है?”. Start with calm light-neutral app surfaces, restrained green accents, strong typography, and a clearly visible portrait video/scene preview. Navigation is Projects, Usage and Settings. The storyboard editor needs a scene list, selected-scene text/narration/visual controls, source references, save/version status, regenerate-scene and approve-storyboard actions. Make editing and review the focus, without billing, teams, fake analytics or marketing sections. Show one normal state and one stale-preview or generation-failure state. Include a narrow-screen adaptation. Keep all actions and hierarchy aligned with Brief → Storyboard → Preview → Export → Publish/Finish. Do not imply that videos auto-publish or that media is deleted after clicking Download.

Generate these first screens, review their structure, and only then expand to the remaining inventory. Reuse the same design system across screens.

## Review and handoff checklist

1. Can the owner identify the next action and which version is being edited/exported?
2. Are Hindi titles/narration/captions readable with realistic text lengths?
3. Does each critical error preserve work and offer a safe recovery action?
4. Are publication and cleanup explicit and clearly explained?
5. Are keyboard focus, labels, contrast and mobile layouts addressed?
6. Do screens map to the documented API states without pretending unimplemented capabilities work?

After approval, record Stitch project/screen links, selected variants, tokens (colors, spacing, typography), reusable components, responsive rules and interaction notes in `docs/UI_DESIGN.md`. Stitch output is a visual reference; production components still need real state, validation, accessibility and API wiring.
