# Animarth

Animarth is a private, single-owner workspace for creating short motion-graphics explainers in Hindi and English. It takes a written brief through an editable storyboard, narration, synchronized captions, a browser preview, and a downloadable vertical MP4. The owner can then approve an upload to a connected YouTube channel.

[Hosted app (owner sign-in)](https://animarth.vercel.app) · [Current status](docs/PROJECT_STATUS.md) · [System design](docs/SYSTEM_DESIGN.md)

## Architecture

```mermaid
flowchart LR
    Browser["React workspace"] -->|"Brief, approvals, status"| API["Next.js route handlers"]
    API -->|"Revisions and job records"| Atlas[("MongoDB Atlas")]
    API -->|"Start background work"| Jobs["Vercel Workflow"]
    Jobs -->|"Structured storyboard"| Gemini["Gemini Interactions API"]
    Jobs -->|"Speech and character timestamps"| Eleven["ElevenLabs"]
    Jobs -->|"Render approved preview"| Sandbox["Remotion in Vercel Sandbox"]
    Jobs -->|"Store and retrieve media"| R2[("Private Cloudflare R2")]
    Jobs -->|"Resumable upload and status checks"| YT["YouTube Data API"]
    R2 -->|"Authorized audio and downloads"| Browser
```

| Tool | Role |
| --- | --- |
| Next.js App Router, React, and TypeScript | Project editor, Remotion Player, and server routes for approvals, job status, and media access. |
| Better Auth and Google OAuth | Restrict workspace sign-in to the configured owner. YouTube publishing uses its own channel authorization. |
| MongoDB Atlas | Store brief and storyboard revisions, approval records, job state, and media metadata. |
| Gemini Interactions API | Turn the brief and source notes into a structured storyboard with narration, labels, and motion directions. |
| ElevenLabs | Generate speech one scene at a time and return the character timings used to build captions. |
| Remotion and Vercel Sandbox | Share a composition between browser playback and server export. Render a 1080 × 1920 MP4 at 30 fps with H.264 video and AAC audio. |
| Vercel Workflow and Cloudflare R2 | Run long jobs outside the browser request and store audio, alignment data, videos, and cover images privately. |
| YouTube Data API | Upload an approved MP4 in a resumable session and verify processing, channel, and visibility. |

## Engineering decisions

- **Version what the owner reviews.** Saving a storyboard creates a revision. Approval binds to its ID and content hash. Export checks the approved storyboard, narration job, and caption revisions before starting. [Storyboard persistence](src/server/storyboard-store.ts) · [Export approval](src/server/export-jobs.ts)
- **Reuse speech at scene level.** Cache clips within the project using a fingerprint of the spoken text and synthesis settings. Changing one line only requires new audio for that line. Caption corrections use the existing audio. [Narration worker](src/server/narration-jobs.ts)
- **Share the timeline between preview and export.** Both use the same scene boundaries, caption timing, and Remotion composition. The hosted worker stages the requested assets and renders in an ephemeral Sandbox. Vercel Functions and the Sandbox renderer run in Mumbai. [Timeline](src/lib/preview.ts) · [Composition](src/video/storyboard-preview.tsx) · [Sandbox renderer](src/server/sandbox-render.ts)
- **Treat an upload as a separate approval.** The owner reviews the exact export, destination, visibility, audience, and disclosure. Animarth encrypts the publishing credentials and resumable session URL. If the upload acknowledgement is lost, the worker checks the saved session before attempting to send more bytes. [YouTube connection](src/server/youtube-account.ts) · [Publishing worker](src/server/youtube-publish.ts)

## Project status

The owner verified hosted MP4 export and the YouTube publishing flow. Preview and new exports use reusable motion graphics. Richer visuals, Instagram Reels publishing, and media cleanup are planned. [Project tracker](docs/PROJECT_STATUS.md)

I built Animarth as a personal project with AI-assisted development. The architecture and code links above show how the system works and make its tradeoffs easy to discuss in a technical walkthrough.

## Local development

Use Node.js 22 or newer. Install dependencies with `npm ci` and configure an ignored `.env.local` using [the env template](.env.example). The app uses Google OAuth, Gemini, ElevenLabs, Atlas, and R2. Register the callbacks shown in the template and open the app at the exact origin used for `BETTER_AUTH_URL`.

For a fresh database, review `npm run db:plan`, then run `npm run db:migrate` and `npm run db:check`. Start the app with `npm run dev` and open the [local sign-in page](http://localhost:3000/sign-in).

```sh
npm run typecheck
npm test
npm run build
```

## Project documentation

| Document | What it covers |
| --- | --- |
| [System design](docs/SYSTEM_DESIGN.md) | Service boundaries and how a brief becomes an exported video. |
| [API design](docs/API_DESIGN.md) | Request contracts, approvals, job status, and publishing. |
| [Database design](docs/DB_DESIGN.md) | Data ownership, revision history, job records, and the media lifecycle. |
| [Hosted export](docs/F18_F19_LOCAL_EXPORT.md) | The render worker, private downloads, and export verification. |
| [Sample pipeline](docs/SAMPLE_PIPELINE.md) | Run the original Hindi explainer pipeline locally. |
| [Product requirements](docs/PRD.md) and [UI design](docs/UI_DESIGN.md) | Product scope and the workspace design. |
| [Project status](docs/PROJECT_STATUS.md) and [feature backlog](docs/FEATURE_BACKLOG.md) | Verified milestones, open decisions, and planned features. |

The design documents cover the intended architecture. Check the project status for what is deployed and verified.
