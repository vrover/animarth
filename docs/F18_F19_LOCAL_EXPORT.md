# Local MP4 export and downloads

## Browser checks

1. Open an approved, narrated storyboard and choose **Load animated preview**. Watch the current version, then click **Continue to Export** and **Approve and export MP4**.
2. Check the progress in Export. Switch to Projects or close the tab while the local server runs, then return to Export. The same job should be visible.
3. Download the MP4 and cover. Play the MP4 and compare it with Preview. Check both captions and audio at a scene boundary. The files should be 1080 × 1920 portrait.
4. Return to the same review and approve again. The same successful export should be reused. A new approved storyboard or saved caption edit should require a new preview review, and the old download should remain in history.
5. A preview longer than 60 seconds should disable **Continue to Export**. The worker independently checks the same limit from the stored audio.

## Scope and safeguards

- Export snapshots the exact approved storyboard, ordered audio assets, and saved caption versions. The server rejects an older caption version rather than exporting different text from what the owner reviewed.
- A Workflow drives the local renderer in a separate process. It shares Preview's React composition and timeline logic, measures stored audio duration, renders 1080 × 1920 at 30 fps, and validates H.264, AAC and file dimensions before uploading. Captions are included in the MP4. The cover is an automatic still from the first scene with captions hidden.
- The owner can download the most recent 25 exports. Downloads use freshly signed private R2 links. An identical approved snapshot reuses the same queued, running, or ready export.
- New exports currently run on the local server. Hosted Vercel Sandbox execution has not been configured or verified, so hosted routes do not offer to start a local render. Cover selection and publication remain later work.

## Verification

Migration 0007, the production build, typecheck, and all 22 tests passed. A synthetic clip rendered at 1080 × 1920 with H.264 video and AAC audio. A separate 61-second clip was rejected before rendering. An isolated local Workflow check used Atlas and R2 to verify caption conflict detection, exact-input export reuse, owner access, MP4 and PNG downloads, and attachment filenames. Test records and uploaded objects were removed. There were no Gemini or ElevenLabs generation calls. Browser acceptance remains for the owner.
