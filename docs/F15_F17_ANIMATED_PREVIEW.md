# Pronunciation, captions, and animated preview

## Browser checks

1. Open an approved storyboard with narration and click **3 · Preview** in the project navigation. Only the Preview screen should be visible. Choose **Load animated preview**, play through the first scene cut, then use the scene pills below the player to seek and open that scene's audio and captions. Confirm that the visuals, audio, and captions move together and the duration is shown.
2. In any timed scene, choose **Edit captions**. Change a phrase and a timestamp without overlapping its neighbors. Save, then play the scene or preview again. Confirm that the caption changes while the voice stays the same. Reload and verify the saved correction.
3. Under one scene's **Pronunciation override**, copy its narration and respell a word. Save the storyboard, confirm the old preview is marked outdated, approve the new version, and generate narration. The changed spoken line should refresh while other clips are reused.
4. Repeat with the other language. Check that Devanagari is legible and that scene seeking and captions still work near a scene boundary.
5. Switch among **Brief**, **Storyboard**, and **Preview**. The progress bar stays visible while scrolling. The active step shows one screen. A new unsaved project only enables Brief, Preview unlocks after approval, and Export and Publish are disabled.
6. In Storyboard, edit a scene, choose another scene pill, and return to the original scene. Your edit should remain. Move the scene earlier or later and confirm selection follows it. With focus on a scene pill, use the arrow keys to navigate. Switch away from Preview during playback and confirm audio pauses.
7. Create a new brief about a process with recognizable objects, such as evaporation or solar power. Generate a storyboard and open each scene's **Visual plan**. Check that the objects and motion match the visual direction. Approve, generate narration, and compare at least two scenes in Preview. Editing a symbol or motion in the editor should change the preview for the next approved version. Existing audio can be reused when the spoken wording stays the same.
8. To check composed scenes, create a rice brief covering sowing, germination, and harvesting, or a rooftop solar brief covering collection, battery charging, and powering a home from stored energy. In the editor, **Visual plan** should identify the setting, objects, and action and show a still. Approve and play the Preview with audio muted. Watch for the water moving across the field, shoots growing, and harvest progress, or for the sunlight and energy transfer. Scenes using the general diagram library are explicitly marked **Animated diagram** in the editor.

## Implementation

- Pronunciation is an optional replacement for the whole spoken line and part of the saved storyboard revision. The narration cache still keys on spoken text and voice settings. New cue text follows the new audio. Use the caption editor when displayed spelling should differ from what the voice reads.
- Caption corrections are bound to the project, scene, and audio clip. A version check stops concurrent overwrites. Corrections remain on visual-only revisions that use the same clip. Timing edits require an existing alignment and fit within the timed narration.
- Remotion Player uses the existing audio endpoint and measures each audio file's actual browser duration. The vertical composition allocates frames at 30 fps and keeps scene boundaries contiguous. Gemini's storyboard and single-scene requests now return a versioned visual plan alongside the written visual direction. Each visual plan has an arrangement and supported symbols, motions, and optional labels. Remotion draws those elements while the storyboard layout controls the presentation style.
- The editor shows the render plan and lets the owner adjust it. Editing the visual direction changes the instructions for scene regeneration. A new generation must return a valid render plan. Older storyboard records can still open without one, and their original preview behavior is preserved.
- The composed scene catalog adds shared paddy and solar settings with six concrete actions. Gemini chooses a known action in the existing storyboard request or explicitly chooses a diagram for scenes outside the catalog. The editor allows switching treatments and shows a representative still for composed scenes. The Remotion renderer uses each scene's measured audio length to pace the action.
- A saved storyboard change invalidates the earlier preview. Unsaved storyboard changes mark an open preview as outdated. Playback uses the same-origin authorized audio route and does not require public R2 media or R2 browser CORS.
- The sticky stage navigation shows Brief, Storyboard, and Preview in separate views. Scene pills replace the expanded list of scene editors. Export and Publish stay disabled until implemented.
- The browser preview assembles a live timeline. The MP4 export and its reusable render manifest are the next milestone.

## Verification

Migration 0006, the production build, and all 18 unit tests passed. The Atlas/R2 integration check passed for caption saves, request replay, conflicts, out-of-range timing, preservation through visual-only edits, per-line resynthesis, and timeline construction with a simulated ElevenLabs provider. Manual browser playback remains for the owner.

The composed-scene update passed the production build, 22 tests, and the isolated Atlas planning check with simulated Gemini. Remotion rendered a local contact sheet of all six actions. The test scenes use fixed fixtures and require no owner data or provider credits.
