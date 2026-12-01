# Animarth

Personal Hindi motion-graphics explainer prototype. App branding lives in `src/config/brand.ts`.

This checkout currently implements the local sample pipeline, not the hosted SaaS application.

## Local sample

Use Node.js 22+ with native `--env-file` support and install dependencies using `npm ci`. Copy `.env.example` to `.env.local` only if you do not already have a local configuration. Populate Gemini and ElevenLabs credentials locally; never commit them.

```powershell
npm run preflight
npm run sample:plan
# Review artifacts/sample/plan.json before requesting narration.
npm run sample:voice
npm run sample:render
npm run sample:verify
```

The brief is `sample/brief.json`. Output is `artifacts/sample/animarth-crop-rotation-hi.mp4`; five scene stills are in `artifacts/sample/stills`. Generated files and credentials are ignored by Git. Remotion downloads its rendering browser on the first run. Rendering uses local compute; no Vercel/R2 deployment is involved.

Planning and narration are separate commands. Matching saved results are reused. Rendering does not call either AI provider. Provider generation failures are not automatically retried. Before manually rerunning after a timeout, check provider usage: a timed-out response may still have consumed allowance.

The narration command checks available included ElevenLabs characters before synthesis. It does not purchase credits or enable billing. Keep Gemini on its free tier in AI Studio; a successful model lookup does not establish that a key's billing is disabled.

## Verification

```powershell
npm run typecheck
npm test
```

Captions and scene boundaries derive from ElevenLabs original-text character alignment. Timing mismatches fail rather than silently estimating sync. Noto Sans Devanagari is bundled for Hindi shaping. Review the exported video for speech, pacing, and readability before publication.

## Design documents

- [Product requirements](docs/PRD.md)
- [System design](docs/SYSTEM_DESIGN.md)
- [Database design](docs/DB_DESIGN.md)
- [API design](docs/API_DESIGN.md)
- [Sample pipeline](docs/SAMPLE_PIPELINE.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Stitch UI design brief](docs/UI_DESIGN_BRIEF.md)

The owner accepted the first sample on 1 December 2026. This baseline includes the prototype, design contracts, implementation plan and Stitch brief. UI review comes before application implementation; the hosted application is not implemented.

For the first sample, Gemini 3.8 Flash returned two service errors; Gemini 3.5 Flash generated the plan. To reuse that planner cache, run `npm run sample:plan -- --model=gemini-3.5-flash`. The configured default remains unchanged. `node scripts/review-sample.mjs` records the sample-specific editorial pass before narration.
