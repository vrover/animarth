# Animarth — UI design handoff

Reviewed: 2 December 2026. Status: visual baseline accepted with mandatory implementation corrections. F01 shell and application font are accepted; F02 standalone auth states are implemented with live sign-in verification pending. See [project status](PROJECT_STATUS.md).

The owner accepted keeping the main layouts and resolving the remaining issues during implementation. This is a review of static designs, not evidence that interactions, accessibility, integrations or rendering work. Another broad Stitch generation round is not required before implementation. Each feature must meet the requirements below before it is accepted.

References: [implementation plan](IMPLEMENTATION_PLAN.md), [feature backlog](FEATURE_BACKLOG.md), [PRD](PRD.md), [API design](API_DESIGN.md), [database design](DB_DESIGN.md).

## Design source and selected references

[Animarth Stitch project](https://stitch.google.com/projects/3873509932727354886). IDs below identify screens within that project. Stitch screens may be edited in place; these references are not immutable snapshots. The historical [prompt brief](UI_DESIGN_BRIEF.md) explains how designs were generated; this handoff supersedes conflicting prompt or screen copy. Backend behavior remains governed by the product and API contracts; resolve discrepancies explicitly before implementing the affected feature.

| Area | Selected screen IDs |
| --- | --- |
| Dashboard | Desktop `768a19471a5e416da44767ce2c58df0e`; mobile `bcda1c82e75b455ead7f56db6e39284d`; empty `c065ede0ae5d4594b86754b69d103ec7` |
| New Hindi brief | Desktop `301468452b834b5da70b785d604f7aae`; mobile `32b803c66467456cbb37d9d5431a1c39` |
| Saved English brief | Desktop `3099d8b088fd49fabc25926401363c79`; mobile `da9f0431f8c34f35b035f6416aafc9a3`; components `65f2e58c9ca34883a3da332adf586afa` |
| Storyboard | English desktop `be2c1ba479344722a57577d436e8ecde`; Hindi desktop `f93ead64c6c74c72a3129fddb4353fe2`; mobile `553a1116e75f42dbad712ec600c31d8c`; components `416f9f65032d41ca9dce361f9075dde7` |
| Preview | Hindi desktop `5b17b7fa791f4d839f5de3a14fe41de3`; Hindi mobile `c785a760c2a147ec9e7266e9e1d8ee66`; English desktop `ce012410d7f247d1a83ef046f96ad3a6`; components `d92614311b8143c49454262a98a8786a` |
| Export | In progress `28f91245ab1c4621826ada139fc628fe`; ready desktop `2db50ded30774867ab423c21955cbb52`; ready mobile `cf930460edad426ea560bf21dec8d9f6`; components `91793c91ef074db2ae35fef80219b5e3` |
| Publish | Setup desktop `1a2d3b648cd045df9ffbf0d8fffbe3ff`; mobile `314de9e0cbf6442bb6090c7d2a124f0b`; partial result `adae25b20e484caf8db1e9ae9de88d67`; components `b8e19ca010554abc986ab81dc4fdf181` |
| Settings | Desktop `239538821a3c479685068299c3b6949a`; mobile `5d139e1fa5d64645bbc18e6702c8a750`; components `3132fd6c1cbd43038cefed3508c48a43` |
| Sign-in/access | State reference `a55e0859b0e34b05acd0df4e824d62ad`; standalone desktop/mobile layouts still to implement |
| Usage | Desktop `6630c4265b1743cc876d79d56afc7da4`; mobile `07cc7da6a5e14e5caa29cd77e51b3aa0` |
| Media cleanup | Management `b05256af47774368a6cb760c00dee128`; removed `4498a9d971f843a3915a85400c8fd34e` |

## Shared design rules

Generic, minimal professional interface with light neutral surfaces and restrained indigo accents. Navigation follows Brief → Storyboard → Preview → Export → Publish. Agriculture is example content only. Branding comes from shared configuration.

Suggested starting tokens: background `#F7F8FC`, surface `#FFFFFF`, text `#172033`, secondary text `#596579`, border `#DCE2EC`, accent `#4F46E5`, selected surface `#EEF2FF`. Finalize shared tokens and accessible combinations in F01. Application font family is still open; use a consistent readable sans-serif and review it in F01. Remove the isolated serif treatment on mobile Usage. The confirmed **video** fonts are Inter for English and Noto Sans Devanagari for Hindi; this does not constitute approval of application typography.

Use real components and media, not screenshot-based interfaces. Desktop and mobile show the same composition. Preserve Hindi shaping and allow long labels without clipping. Verify keyboard navigation, visible focus, field labels, contrast and status announcements in implementation.

Do not copy decorative claims such as Pro, 4K, 60 fps, quality certification, guaranteed reach or permanent availability. Omit engine versions, hashes, GPU details, storage paths and raw errors from normal user flows. Display actual durations, sizes, usage and progress; unknown values are not zero. V1 output is portrait 1080 × 1920, 30 fps, H.264/AAC MP4, with a maximum actual export duration of 60 seconds.

## Required corrections and acceptance behavior

These requirements are open until the corresponding feature is implemented and verified. Selected screenshots containing conflicting states are visual references only.

| ID | Feature ownership | Required behavior |
| --- | --- | --- |
| UX01 | F01–F02 | Build responsive standalone sign-in from the state reference. Include loading, failed sign-in and access-denied states; never reveal the owner's allowlisted email. Share navigation, typography, buttons, fields, status chips and dialogs across screens. |
| UX02 | F07–F08 | Select Hindi (default) or English before the first Save draft or Generate storyboard action. Creation locks language permanently, including drafts. Thereafter show it read-only and direct language changes to a new project. Fix narrow-screen overflow. Reconcile the optional audience field in the UI with any required field in product/API schemas before building the form. |
| UX03 | F10–F13 | Storyboard approval starts unchecked and resets after edits. Approve & generate preview requires a saved, valid, current revision and binds to that exact revision. Reference illustrations are not finished video previews; narration playback is unavailable before synthesis. Failed regeneration preserves the previous draft; late proposals never overwrite newer edits. |
| UX04 | F14–F17 | Resolve a configured male voice for the project language. George was accepted for the sample only; production voice configuration still needs verification. Preview narration is read-only with Edit scene routing to Storyboard. Caption text and start/end times are editable (for example `00:07.000`, end greater than start), with audio reuse for caption-only edits. Captions cover all speech in readable short groups. |
| UX05 | F16–F18 | Caption changes clear review and mark preview outdated: “Captions updated. Update the preview before exporting.” Enable Update preview only when needed. Export requires a fresh, valid, saved and reviewed composition, no conflicting active job, and actual duration at most 60 seconds. An overlong preview remains playable and directs the owner to shorten narration; never silently trim or speed up speech. Preserve previous successful previews after failure. Fix mobile header/scene-label clipping and remove unsupported “Quality check complete” claims. |
| UX06 | F18–F20 | Only the explicit Approve & export command starts a deduplicated render. GET, page arrival, reload and polling never start rendering. Show queued/rendering/preparing download without fabricated percentages. Do not expose cancel or editing controls during active export; retain required backend cancellation/recovery protections. Ready state plays the actual final MP4 without sound autoplay. Repair the missing language value and inconsistent duration formatting using real metadata. |
| UX07 | F19–F20 | Download is independent of publishing. Refresh an expired or failed download link without rerendering. Clearly label previous exports; retained older files can be downloaded but cannot be published as if they represent the current approved composition. Preserve export inputs and revision identity. No automatic cleanup after download. |
| UX08 | F24–F27 | Initial Publish has no destinations selected and a disabled action prompting destination selection. Existing populated designs represent an after-selection state. YouTube audience has no preselected answer; require explicit choice. Default visibility is Private, and results reflect the actual chosen visibility. Preserve metadata through connection retries. Connected-but-unavailable accounts have an actionable Settings link. No automatic publication, scheduling or cancel-dispatch UI. |
| UX09 | F25–F27 | Show independent destination outcomes. Retry only failed destinations; reconcile unknown outcomes before retrying. Processing is not success. Show links only after confirmed publication; never guarantee permanence or reach. Validate applicable metadata, disclosures and attribution against the actual integrations. |
| UX10 | F14,F24 | Settings shows read-only owner Google identity, one connection per platform and read-only Hindi/English configured voice status. Replace blank state cards with disconnected, reconnect-required, failed connection and missing-voice states. Disconnect confirmation explains existing posts remain; disable disconnect while dependent publishing is active. |
| UX11 | F21 | Provide 7/30-day usage views with input/output tokens and narration characters shown separately. Distinguish raw characters from provider-billed units. Restore Status heading and values on every row. Failed requests can consume usage; missing measurements show unknown. Include separate empty/error states; no billing plans or invented cost charts. |
| UX12 | F22 | Use a compact project media panel. Cleanup requires confirmed publication or an explicit, initially unchecked saved-copy affirmation when there is no confirmed publication. Make the affirmation visible. A download click alone proves nothing. Block cleanup during active consumers/jobs. Retry partial deletion without prematurely claiming media is removed. Neither download nor publish triggers automatic cleanup. |
| UX13 | F22–F23 | Removed state retains scripts, metadata and confirmed post links; playback/download are unavailable. Do not display misleading 0 MB, no-fee or permanent-availability promises. F23 remains an explicit new-generation action with a new epoch and renewed approval as applicable, not automatic restoration or a one-click claim that deleted assets can be recovered. |

## Implementation review procedure

For each feature, use its selected references plus the applicable UX requirements above. Implement consequential loading/error/stale/conflict states along with the happy path. Demonstrate desktop and narrow-screen behavior and representative Hindi/English content; record evidence and remaining limitations in the backlog. Static design acceptance does not close these requirements.

Implementation go-ahead was given on 2 December 2026. F01 shell, navigation and Inter application typography with Hindi fallback are accepted. F02 standalone auth states are implemented and checked at desktop/mobile widths; live-session verification is still pending. Follow F03–F06 with persistence and early hosted-render validation before the full editor. Platform connections and both publication destinations remain part of V1 after generation works. UX01 remains open until F02 live acceptance; no other UX requirement is closed by the shell alone.
