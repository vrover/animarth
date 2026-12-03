# Pronunciation, captions, and animated preview

## Browser checks

1. Open an approved storyboard with narration and click **3 · Preview** in the project navigation. Choose **Load animated preview**, play through the first scene cut, then use the scene buttons to seek. Confirm that the visuals, audio, and captions move together and the duration is shown.
2. In any timed scene, choose **Edit captions**. Change a phrase and a timestamp without overlapping its neighbors. Save, then play the scene or preview again. Confirm that the caption changes while the voice stays the same. Reload and verify the saved correction.
3. Under one scene's **Pronunciation override**, copy its narration and respell a word. Save the storyboard, confirm the old preview is marked outdated, approve the new version, and generate narration. The changed spoken line should refresh while other clips are reused.
4. Repeat with the other language. Check that Devanagari is legible and that scene seeking and captions still work near a scene boundary.

## Implementation

- Pronunciation is an optional replacement for the whole spoken line and part of the saved storyboard revision. The narration cache still keys on spoken text and voice settings. New cue text follows the new audio. Use the caption editor when displayed spelling should differ from what the voice reads.
- Caption corrections are bound to the project, scene, and audio clip. A version check stops concurrent overwrites. Corrections remain on visual-only revisions that use the same clip. Timing edits require an existing alignment and fit within the timed narration.
- Remotion Player uses the existing audio endpoint and measures each audio file's actual browser duration. The vertical composition allocates frames at 30 fps, keeps scene boundaries contiguous, and draws three reusable motion layouts using the storyboard title and labels. Visual direction remains planning guidance.
- A saved storyboard change invalidates the earlier preview. Unsaved storyboard changes mark an open preview as outdated. Playback uses the same-origin authorized audio route and does not require public R2 media or R2 browser CORS.
- The browser preview assembles a live timeline. The MP4 export and its reusable render manifest are the next milestone.

## Verification

Migration 0006, the production build, and all 18 unit tests passed. The Atlas/R2 integration check passed for caption saves, request replay, conflicts, out-of-range timing, preservation through visual-only edits, per-line resynthesis, and timeline construction with a simulated ElevenLabs provider. Manual browser playback remains for the owner.
