# Local sample pipeline

Status: Local sample rendered, technical checks passed, and owner accepted the result on 1 December 2026. Included in the initial repository baseline.

## Sample scope

Topic: **फसल चक्र क्या है?** Hindi educational short with five scenes, reusable React motion-graphics layouts, male narration and highlighted captions. Target: 30–60 seconds, portrait 1080 × 1920 at 30 fps, H.264/AAC MP4.

The source notes in `sample/brief.json` explain crop rotation without prescribing a regional crop schedule. Sources: [FAO sustainable rotations](https://www.fao.org/4/v9926e/v9926e06.htm), [FAO legumes](https://www.fao.org/family-farming/detail/en/c/1401678/), [UNCCD rotation overview](https://www.unccd.int/land-and-life/sds/toolbox/crop-rotation).

## Execution

1. `preflight.mjs` checks model access, ElevenLabs allowance, and voice metadata without generating media. Required key permissions include User Read, Voices Read, and Text to Speech.
2. `plan.mjs` sends source notes and layout constraints to Gemini. Structured JSON is validated and saved with model, input fingerprint, sources, and token usage. Review this before narration.
3. `narrate.mjs` sends the complete script in a single request to ElevenLabs with timestamps. Audio and original-text alignment are saved before downstream processing to avoid repeating synthesis if a later local step fails.
4. `timing.mjs` maps original character offsets to word timestamps, groups short captions without splitting Hindi words, and computes scene boundaries and total frame count. It fails on missing or mismatched alignment.
5. `render.ts` bundles the layouts, renders a still per scene, and encodes the final MP4 using Remotion. Provider keys are not loaded by the render command or included in the browser bundle.

Local files replace MongoDB and R2 for this prototype. Full workflow retries, owner approvals, immutable revisions, and publishing remain future application work.

## Layouts

- **Hero**: strong headline, animated field illustration, three key labels.
- **Diagram**: crop alternation or soil/legume illustration with explanatory labels.
- **Steps**: three animated numbered benefit cards.

The layout registry is separate from provider code. The current prototype specializes illustration choice by scene index for this sample. Before broadening topics, replace that assumption with validated semantic illustration IDs and versioned layout schemas. Gemini selects data, never executable React or arbitrary asset URLs.

The agriculture theme uses forest green, cream, leaf green and ochre. Noto Sans Devanagari comes from the locally installed Fontsource package; its license is distributed with that package. Sample branding is centrally configurable. Captions sit above the lower social UI area, but destination-specific safe-area review remains necessary.

## Cost and account findings

- Gemini `gemini-3.8-flash` is available to the configured key. Its published standard pricing includes a free tier; account billing status is not exposed by the model list. [Pricing](https://ai.google.dev/gemini-api/docs/pricing).
- Two generation attempts with 3.8 Flash returned HTTP 503. A one-off `gemini-3.5-flash` fallback generated the sample storyboard. The configured default was not changed. Its plan and usage metadata are retained locally. A reproducible editorial pass shortened headings and qualified benefits before synthesis.
- ElevenLabs reported Free with 10,000 characters remaining before generation.
- The reviewed narration is 550 characters / 112 whitespace-delimited words. The first timestamp-derived timeline is about 42.13 seconds with 26 caption groups. Verify final media duration independently after rendering.
- After synthesis, ElevenLabs reported 440 allowance units used and 9,560 remaining; its charged usage differs from raw input character count. Keep provider-reported consumption separate from script length. The saved MP3 measures 40.96 seconds before lead-in and end padding.
- Gemini reported 414 input tokens, 393 candidate tokens, and 2,055 thinking tokens (2,862 total) for the successful plan. Actual billing must be checked in the provider account; token counts alone are not a charge report.
- The initially configured voice was unavailable. The owner approved the premade male **George** voice for this sample. Its metadata describes a British English voice; assess its Hindi pronunciation and accent before choosing a production voice.
- Rendering is local. No paid plan, overage, hosting deployment, or social-media publication is authorized by this prototype.

## Sample verification result

- Export: `artifacts/sample/animarth-crop-rotation-hi.mp4`, 4,217,851 bytes.
- Media probe: 1080 × 1920, 30 fps, H.264 video, AAC audio, 42.133333 seconds.
- Five scene midpoint images inspected: Hindi shaping, text placement, and clipping checked.
- TypeScript checks and two timing tests pass. Tests cover Hindi combining-character preservation and rejection of mismatched/invalid timestamps.
- Narration is not truncated; caption intervals fall within the export duration.
- The owner reviewed and accepted the sample. George is the initial configurable app voice; further crop names, places, numbers and pronunciation overrides still need representative coverage. Automated timing checks alone do not establish perceptual speech quality.
- Local credentials, generated media and dependencies are ignored by Git. No deployment or publication was performed during sample validation.

## Remaining limitations

The prototype has one local sample directory and is not concurrency-safe. It is not a job runner, production API, or database implementation. Generation cache fingerprints prevent identical repeats, but a changed brief replaces the sample plan; copy outputs before running a new sample. A network failure after generation may require checking provider history manually.

The [DB design](DB_DESIGN.md) and [API design](API_DESIGN.md) now specify the hosted application contracts. The local sample uses a single narration request; the app design uses per-scene narration for edit/reuse support. Hosted execution, database access and publishing still require implementation and deployment validation. Follow the [implementation plan](IMPLEMENTATION_PLAN.md), starting with Stitch UI review.
