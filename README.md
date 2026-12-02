# Animarth

Personal motion-graphics explainer platform targeting Hindi and English. The current local prototype demonstrates Hindi; Hindi/English selection is planned at project creation, defaulting to Hindi and locked thereafter. A different language requires a new project. App branding lives in `src/config/brand.ts`.

This checkout implements the local sample pipeline, accepted F01 shell/F02 Google owner authentication, and F03 database foundations awaiting owner-run migration verification. Saved-project UI, hosted generation and publishing are not connected yet.

## Application preview

Run `npm ci`, then `npm run dev` and open [local sign-in](http://localhost:3000/sign-in). Use the exact origin configured in `BETTER_AUTH_URL`; `localhost` and `127.0.0.1` have different cookies and origins. The server binds to loopback. Projects, Usage and Settings now require the authorized Google account. Unavailable generation actions remain explicitly disabled or labeled.

Run `npm run build` for a production build and `npm start` to preview it locally. Hosted setup and release verification remain pending. Local Remotion assets under `/generated/` are blocked by the application proxy.

Configure the ignored `.env.local` using `.env.example`. See [Google sign-in setup and verification](docs/F02_AUTHENTICATION.md); no passwords or API keys belong in Git. Public auth browser tests use isolated fake configuration and never call live Google/Atlas.

Before starting against a fresh database, run `npm run db:plan`, review its output, then `npm run db:migrate` and `npm run db:check`. Database changes are explicit; request handlers do not apply the foundation migration. See [F03 manual testing scenarios](docs/F03_DATABASE_FOUNDATIONS.md). The agent runs automated checks; manual testing is performed by the owner.

See [F01 implementation and verification](docs/F01_APP_SHELL.md) for browser checks, screenshots and remaining work.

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

- [Current project status and progress tracker](docs/PROJECT_STATUS.md)
- [Product requirements](docs/PRD.md)
- [System design](docs/SYSTEM_DESIGN.md)
- [Database design](docs/DB_DESIGN.md)
- [API design](docs/API_DESIGN.md)
- [Sample pipeline](docs/SAMPLE_PIPELINE.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Progressive feature backlog](docs/FEATURE_BACKLOG.md)
- [UI design handoff and implementation corrections](docs/UI_DESIGN.md)
- [Historical Stitch UI design brief](docs/UI_DESIGN_BRIEF.md)

The UI handoff records selected screens and required corrections for a general-purpose interface. Application fonts will be finalized in F01. Inter and Noto Sans Devanagari are confirmed for video typography only. Gemini Interactions API is selected for the app; the local sample still uses `generateContent` until implementation.

The owner accepted the first sample on 1 December 2026 and F01 on 2 December 2026. F02 is ready for live sign-in verification; F03 database foundations follow. The hosted application is not implemented.

For the first sample, Gemini 3.8 Flash returned two service errors; Gemini 3.5 Flash generated the plan. To reuse that planner cache, run `npm run sample:plan -- --model=gemini-3.5-flash`. The configured default remains unchanged. `node scripts/review-sample.mjs` records the sample-specific editorial pass before narration.
