# Project drafts milestone — F07/F08

Date: 2 December 2026. Status: implemented; owner browser acceptance pending.

## Delivered

- Create a generic brief, choose Hindi/English, target 30/45/60 seconds, and add optional title/audience/takeaway and up to ten source passages. Citations are stored without fetching URLs. Topic-derived titles need no AI calls.
- First Save draft creates the project and permanently locks its language in UI/API. Drafts can exist before voice configuration (`voice:null`).
- Dashboard shows real owner-scoped projects with signed keyset pagination, 20 per page.
- One-second serialized autosave for existing projects, manual save, saved/error states and navigation warnings. Uncertain retries retain their idempotency key.
- Conflicting tabs preserve unsaved text. Review latest displays the saved form; reapply creates a new revision. Discard requires confirmation.
- Immutable revisions and latest-50 history summaries. Semantic no-ops create no revision. Full historical snapshot browsing/adoption and history pagination remain planned.
- Exact-origin mutations, bounded JSON, per-request owner checks and atomic project/revision/command writes. Migration 0002 adds revision/command constraints without editing applied 0001.

## Automated evidence

- 18 unit tests passed: 2 timing, 5 auth, 11 database/brief tests.
- Atlas integration passed: persistence, replay, changed-payload conflict, foreign-owner rejection, language lock, competing writes with exactly one winner, immutable history and semantic no-op. Isolated test records were removed.
- Both migrations applied/checked with no issues or pending changes.
- Production build/typechecking passed after allowing Windows junction creation and correcting the source-note type.
- No agent manual browser testing, AI provider spending or external publication.

## Browser-only scenarios

Open http://localhost:3000/projects. No terminal commands needed.

1. New project: leave topic blank and Save draft. Expect validation and no created project.
2. Create a Hindi draft. Save. Expect a project URL, revision 1, locked Hindi language and saved state.
3. Reload, return to Projects and reopen. Expect the same brief and one dashboard card.
4. Create an English project. Expect English locked after saving and reloading.
5. Edit a saved title/topic, pause and wait for All changes saved. Reload. Expect edits retained, revision advanced and history updated.
6. Add source title/notes/HTTPS reference, save and reload. Remove the source and save again. HTTP links or incomplete source notes should show validation while preserving your form.
7. Open a project in two tabs. Save in A; edit B. Expect conflict feedback preserving B's text. Review latest and Reapply my edits. Repeat with Discard edits and load latest; expect confirmation.
8. Edit and immediately click All projects. Expect a warning; cancel to keep editing. Wait for saved state before leaving normally.
9. Narrow the browser to phone width. Check fields, save action, source controls and history remain usable.
10. Sign out and open a copied project URL. Expect sign-in protection. Sign back in to return to your projects.

Optional recovery check: use the browser Network panel to go offline while editing a saved project. Expect a save error with text retained. Restore connectivity and Retry save; expect no duplicate save.

Generate storyboard remains explicitly disabled until generation is connected. No AI credits are used in this milestone.
