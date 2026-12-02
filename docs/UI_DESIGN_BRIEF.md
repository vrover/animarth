# Animarth — Stitch prompts

Status: Historical generation brief. Screens were generated and reviewed; the visual baseline was accepted with implementation corrections on 2 December 2026.

Use [UI_DESIGN.md](UI_DESIGN.md) for the current screen selection, interaction requirements and correction checklist. It supersedes conflicting instructions in these original prompts, including export controls, settings, publishing and cleared-media actions. These prompts are retained as design history, not the current implementation acceptance contract.

Animarth is a general-purpose AI motion-graphics video creation platform. Agriculture is one sample, not the product identity. V1 remains single-owner, with selectable Hindi or English narration/captions, reusable animations and portrait MP4 export. Generic positioning does not add avatars, generated footage, billing, teams or unsupported formats.

References: [Feature backlog](FEATURE_BACKLOG.md) · [Implementation plan](IMPLEMENTATION_PLAN.md).

## How to use

Use one Stitch project. Paste the shared direction together with prompt 1 first. Review that direction before generating the storyboard. For later prompts, tell Stitch to reuse the approved design system; prepend the shared direction if context is lost. Generate screens progressively, not all in one request. Share the project link/screens for review before implementation.

## Shared direction — prepend to the first prompt

```text
Design Animarth, a general-purpose AI motion-graphics video creation workspace. Users turn an idea or source notes into an editable storyboard, narrated animated video, preview and export. It serves educators, experts and creators across science, technology, workplace learning and everyday knowledge. Do not make the interface agriculture-specific or use farming imagery as the brand identity.

Style: futuristic through precision and simplicity, modern, professional, minimal and highly usable. Use generous whitespace, crisp geometry, restrained depth and consistent moderate corner radii. Light canvas #F7F8FC, white surfaces, primary text #172033, secondary text #596579, borders #DCE2EC, indigo primary actions #4F46E5 and selected surfaces #EEF2FF. Reserve green/amber/red for status. No neon, excessive gradients, glassmorphism or decorative analytics.

Application typography is not yet selected: propose a clean, professional, highly readable font system for review. Suggested UI sizes: body 16px, labels 14px, headings 28–32px, Hindi editor 18–20px with generous line height. Confirmed fonts apply to VIDEO content only: Inter for English video text and Noto Sans Devanagari for Hindi video text/captions, including inside the video preview. Do not treat these as approved application fonts. Avoid tight Hindi letter spacing. Provide clear labels, visible keyboard focus, comfortable touch targets and text with status colors.

Main navigation: Projects, Usage, Settings. Project flow: Brief → Storyboard → Preview → Export → Publish. One clear primary action per screen. English controls and selectable Hindi or English video content. V1 supports portrait 9:16 motion-graphics videos, target 30–60 seconds. Use progressive disclosure for secondary settings. Show save/version state without technical IDs. No billing, teams, upgrade prompts, avatars, stock-footage library, complex timeline or fake audience metrics. Video themes may vary; application chrome stays consistent.
```

## Prompt 1 — Projects dashboard

```text
Using the Animarth direction, design a 1440px desktop Projects dashboard. Include a slim sidebar, compact heading, search, a simple status filter and one prominent “New video” button. Show compact project cards with portrait thumbnails, title, stage, last edited time and Resume action.

Use varied examples: “How solar panels work” (Storyboard), “Password safety” (Preview ready), “The water cycle” (Export ready), “Employee onboarding” (Draft). Thumbnails suggest abstract diagrams/motion graphics. Avoid farming branding, giant metric cards and fabricated views.

Also show an empty state: “Turn an idea into a clear video” with “Create your first video”. Include a media-cleared card with Regenerate instead of a working Play button. Keep the page calm, useful and easy to scan.
```

## Prompt 2 — Create a video brief

```text
Reuse the approved Animarth shell. Design the Brief screen with one focused form and a compact output summary. Fields: topic/prompt, audience, optional takeaway, optional pasted source notes and citation links. Put extra context such as location/date under “Additional context”; no agriculture-specific fields by default.

Example: “Explain how solar panels turn sunlight into electricity.” Video language selector: Hindi / English; default Hindi; editable only before project creation. Helper: “Used for narration, captions, and on-screen text.” Output summary: selected language, male narration, portrait 9:16, target 45 seconds. Allow duration within 30–60 seconds. Keep voice/style details collapsed. Primary action: “Generate storyboard”. Show draft save status and an inline validation-error variant. Make clear that this step does not generate narration or publish anything.
```

## Prompt 3 — Storyboard editor

```text
Reuse the Animarth design system. Design a Storyboard editor for “सौर पैनल कैसे काम करते हैं?”. Use a compact ordered scene list on the left, selected-scene editing in the center, and a portrait scene preview on the right. Label the preview as a visual draft until narration exists. No complex multitrack timeline.

Scene headings: “सूरज से बिजली”, “सौर सेल की भूमिका”, “बिजली कैसे बनती है?”, “घर तक बिजली”, “एक आसान सारांश”. Provide title, narration, layout and visual-instruction controls. Use generic layout choices such as Text highlight, Steps and Diagram. Include reorder/add/remove controls. Collapse source references and pronunciation details. Offer two opening-hook choices.

Show save state and readable version number. Local action: “Regenerate this scene”; full regeneration belongs in secondary actions. Primary action: “Approve & prepare preview”, explaining that it approves the script and creates narration. Persisting approval and starting narration remain separate backend operations. Include a failed-regeneration state that preserves existing content.
```

## Prompt 4 — Narrated preview

```text
Reuse Animarth's shell. Make a large portrait Player the focal point, with play/seek controls, actual duration (42 seconds), compact scene navigation and readable Hindi captions. Use Noto Sans Devanagari. A science-diagram video theme should not change the application's colors.

Include a focused correction panel with Narration, Captions and Style sections. Select a scene before editing. Explain that narration edits refresh voiceover; caption-display edits are different. Keep advanced options collapsed. Show voice name and preview version unobtrusively.

Primary action: “Approve & export”. Secondary: “Back to storyboard”. Add an outdated-preview variant with “Your script has changed” and “Refresh preview”; stale output cannot be approved as current. Add an over-duration warning with a clear shorten-script action. No decorative waveforms or extra AI-chat panel.
```

## Prompt 5 — Export and download

```text
Reuse the Animarth design system. Create Export screen variants for rendering, ready and failed. Rendering shows the approved version and meaningful stage/progress, explaining the user can leave and return. Include cancellation-pending behavior without promising immediate termination or refunds.

Ready shows a portrait thumbnail/player, 1080×1920 MP4, actual duration, selected cover and primary “Download video”. Offer Publish as the next workflow action and compact export history. Failed rendering offers a clear safe Retry action. Do not invent completion-time estimates.

Keep “Finish and clear media” separate as a secondary action. Downloading never automatically clears media. Avoid large celebratory graphics and fake performance statistics.
```

## Prompt 6 — Finish and clear media

```text
Design Animarth's “Finish and clear media” confirmation. Clearly explain that cloud audio, previews and MP4s will be removed; scripts/settings/post links remain; regeneration may use additional allowance. Require confirmation of a usable local copy or completed publication. A Download click is not proof of either.

Provide explicit “Clear media” and safe Cancel actions. Show a waiting variant where active rendering or platform processing still needs the files. Also show the resulting project: Media cleared, retained script/links, no working preview/download, and a Regenerate action. Use plain language, never storage object keys or media epochs.
```

## Prompt 7 — Settings and personal usage

```text
Reuse Animarth's design system. Create separate Settings and Usage screens. Settings includes the owner Google identity, voice/planner defaults, and Instagram/YouTube connection cards. Example voice: George. Do not show API-secret fields. Default changes apply to new work, not existing approved videos.

Usage includes date range, optional project filter, recent attempts and provider-specific consumption units. Distinguish estimated cost from unknown cost. Do not combine tokens, characters and rendering seconds into a fake credit balance. No subscriptions, revenue charts or audience analytics. Clearly mark illustrative data.

Show disconnected/reconnect-required social accounts. Signing in with Google must not imply YouTube publishing authorization.
```

## Prompt 8 — Publish review

```text
Design Animarth's Publish review for an exported video. Show its version, small portrait preview and selectable Instagram/YouTube account cards. Reveal only fields for selected destinations.

YouTube: title, description, optional tags, visible privacy selection initially Private, explicit audience and applicable synthetic-content choices. Do not infer audience answers from an educational topic. Instagram: caption and supported cover/share options. Show attribution requirements before approval rather than silently changing approved text.

Primary action names destinations, for example “Publish to 2 platforms”, with a clear final account/settings summary. Include a disconnected-account state. No automatic publication, scheduling calendar, campaigns, analytics or post deletion in V1.
```

## Prompt 9 — Publication progress and recovery

```text
Design separate Instagram and YouTube result cards in Animarth. Show an illustrative partial outcome: one confirmed published with View post, the other requiring reconnect or safely retryable. Preserve a successful destination when the other retries.

Include a distinct uncertain-result state: “Checking whether your video was published”, with Check status instead of a blind Publish again action. Distinguish uploading, platform processing and confirmed publication. Files stay available while either destination needs them. Explain that abandoning further attempts does not delete an existing remote post. Offer finish/cleanup with correct readiness guidance, not a misleading all-success banner.
```

## Prompt 10 — Mobile and failure-state pass

```text
Adapt the approved Animarth dashboard, brief, storyboard and preview to 390px mobile width. Keep tokens/action labels consistent. Replace desktop columns with Scene / Edit / Preview navigation; do not squeeze three columns together. Preserve selected scene, save state and one clear primary action. Handle the on-screen keyboard and long Hindi text.

Include visible focus, labels, comfortable touch targets, no hover-only controls and no horizontal form overflow. Add states for unsaved edits, conflicting saves from another tab, provider quota exhaustion and a generated proposal arriving after a newer edit. Preserve user work and show an understandable next action, without internal IDs/errors.
```

## Review and handoff

Review dashboard/storyboard direction early. Check generic identity, action hierarchy, Hindi text, navigation, responsive behavior and failure recovery. Record approved Stitch links/variants, tokens and component rules in `docs/UI_DESIGN.md` when available. Generated HTML is a reference, not production-ready app code. Validate color contrast and font metrics during implementation.

## Fixed project language (V1 decision)

Support Hindi (`hi-IN`, default) and English (`en-IN`), one language per project. Select before the first Save draft or Generate storyboard action. That action creates the project and locks its language permanently, including while still a draft. Show language read-only thereafter; a different language requires a new project. Narration, captions, and on-screen text follow the selection; prompts may use either language and application controls remain English. Resolve a configured male voice for each language. V1 has no language-change or translation workflow.

Brief screen: replace the fixed language value with a Hindi / English selector before creation. Helper: "Used for narration, captions, and on-screen text. Language cannot be changed after creating the project." Existing drafts and every later stage show a read-only value. Do not add a language-change dialog.
