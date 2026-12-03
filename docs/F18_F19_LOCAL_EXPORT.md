# MP4 export and downloads

## Browser checks

1. Open an approved, narrated storyboard and choose **Load animated preview**. Watch the current version, then click **Continue to Export** and **Approve and export MP4**.
2. At the hosted URL, wait for the job to show **Rendering**, then close the tab. Return to Export after a few minutes. The same job should be visible and continue to completion without the original tab. For local testing, keep the local server running.
3. Download the MP4 and cover. Play the MP4 and compare it with Preview. Check both captions and audio at a scene boundary. The files should be 1080 × 1920 portrait.
4. Return to the same review and approve again. The same successful export should be reused. A new approved storyboard or saved caption edit should require a new preview review, and the old download should remain in history.
5. A preview longer than 60 seconds should disable **Continue to Export**. The worker independently checks the same limit from the stored audio.

## Scope and safeguards

- Export snapshots the exact approved storyboard, ordered audio assets, and saved caption versions. The server rejects an older caption version rather than exporting different text from what the owner reviewed.
- A Workflow runs the renderer in a Mumbai Vercel Sandbox in production and in a separate process during local development. Both paths share Preview's React composition and timeline logic, measure stored audio duration, render 1080 × 1920 at 30 fps, and validate H.264, AAC and dimensions before uploading. Captions are included in the MP4. The cover is an automatic still from the first scene with captions hidden.
- The owner can download the most recent 25 exports. Downloads use freshly signed private R2 links. An identical approved snapshot reuses the same queued, running, or ready export.
- Hosted exports use the project’s Vercel OIDC identity and a two-vCPU ephemeral Sandbox capped at four minutes. The Sandbox receives the renderer code and the audio and manifest for the individual export. The Workflow uploads the finished files to private R2. Cover selection and publication remain later work.

## Verification

Migration 0007, the production build, typecheck, and all 22 tests passed. A synthetic clip rendered at 1080 × 1920 with H.264 video and AAC audio. A separate 61-second clip was rejected before rendering. An isolated local Workflow check used Atlas and R2 to verify caption conflict detection, exact-input export reuse, owner access, MP4 and PNG downloads, and attachment filenames. Test records and uploaded objects were removed. There were no Gemini or ElevenLabs generation calls. Browser acceptance remains for the owner.

The Mumbai Sandbox rendered a 1.5-second Hindi fixture in 66 seconds and a synthetic 59.3-second five-scene fixture in 152 seconds, including VM setup, package installation, rendering and file retrieval. The longer run produced a 4.1 MB MP4 and an 822 KB cover. These are elapsed times for the two fixtures. The synthetic MP4 and cover were uploaded to R2, verified through signed downloads, and removed. The production build trace includes all 11 worker source files. The owner’s browser test covers the full deployed Workflow path.
