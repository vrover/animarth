# Narration and caption review

An approved storyboard can now generate individual scene voiceovers. The browser can play each scene, show the active caption, and seek to a caption timestamp.

## Voice and credits

ElevenLabs Multilingual v2 enforces each brief's Hindi or English language. George, the male voice used for the sample, is the default for both languages. George is English-labelled, so listen for Hindi accent and pronunciation in the browser. Separate optional environment fields can select a voice for each language.

The account reported 9,560 included credits at setup and George was available. Animarth checks included allowance before starting a batch and before each uncached scene. Narration starts on explicit request for the current approved version. Reusing a clip costs no provider credits.

## Storage and timing

- A durable Workflow runs one scene at a time. A reserved submission with an unconfirmed outcome blocks duplicate synthesis of that line.
- Private R2 holds audio and original and normalized alignment. The owner-scoped audio route supports byte ranges for playback and seeking.
- Clip reuse is scoped to project and media epoch. The key includes the spoken text, voice ID, model, language, and voice settings. Visual edits and scene reorder can reuse existing clips.
- Caption timing uses ElevenLabs' alignment against the original text. Unusable timing is flagged while playable audio is retained. Pronunciation and caption overrides, measured media duration for video composition, and the animated preview remain upcoming.

## Browser checks

1. Open an existing Hindi or English storyboard. Approve its saved version if needed. Click **Generate narration** and reload during generation to check that progress remains visible.
2. Play a scene in each language. Check pronunciation and caption sync. Click a timestamp under **Caption timings** to seek.
3. Change only a scene title or layout, save and approve, then generate narration. The matching clips should be reused. Change one spoken line and repeat to check that only that clip changes.
4. Save an edit and verify that narration for the new version requires approval.

Automated checks use a simulated provider with isolated Atlas and R2 data, and remove the temporary records and objects afterward. The owner's browser checks use the configured ElevenLabs account.

The owner reported that the milestone looks good. This is overall feedback; individual browser scenarios have no separately reported results.
