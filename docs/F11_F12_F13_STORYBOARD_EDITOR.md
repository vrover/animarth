# Storyboard editing and approval

## Browser workflow

Open either existing generated project. Select **Open storyboard editor** to create version 1 from the generated storyboard. The original result remains available under **Original generated storyboard**. Opening the editor uses the saved result and makes no Gemini call.

1. Edit the hook, a scene's narration, layout, labels, or cited source notes. Move a scene up or down. Save and reload. The saved version number and order should persist.
2. Select **Regenerate this scene**, optionally enter a direction, and generate an alternative. The saved scenes should remain unchanged while the job runs. Review the comparison and select **Apply alternative**. Only that scene should change.
3. Select **Approve saved version**. The version should show **Approved for narration**. Save another edit and confirm the new version needs approval.
4. Open the same version in two tabs. Save in the first tab, then try saving or approving the old version in the second. Expect a conflict and the unsaved text to remain available in that tab.
5. Start an alternative, then edit and save the storyboard before the proposal is applied. Once the alternative arrives, it should be marked as belonging to an older version. Save a new brief revision and confirm it needs its own generated storyboard.

Try the main flow in Hindi and English. Reordering, saving, and approval do not call Gemini. Narration comes in the next milestone.

## Storage and API

- `0004-storyboard-editor` adds version heads scoped to project and brief revision, immutable storyboard revisions, and immutable approval records. Existing generated plans are adopted on first open. Scene IDs stay stable through reorder and replacement.
- `GET /api/projects/:id/storyboard` returns the editor version for the current brief. `POST` accepts `open`, `save`, `apply`, and `approve` actions and requires an idempotency key. Mutations serialize with regular brief saves through the project record and guard the saved storyboard version.
- `POST /api/projects/:id/plan` accepts an optional scene target with a saved version, scene ID, and direction. It shares the durable workflow and owner generation slot with full plans. `GET /plan?scene=1` reads scene jobs separately from full storyboard jobs.
- The plan stores an alternative and its provenance. Applying it requires that its source version is still current. Approval binds the stored version ID and content hash to its brief revision. Future narration must verify those against the current saved version before synthesis.
- The editor supports the existing Hero, Steps, and Diagram layouts, stable IDs, and reordering of existing scenes. Scene insertion, removal, visual previews, and expanded layouts remain later work.

## Verification

The Atlas migration and schema check passed. Automated Atlas checks use isolated records and Gemini fixtures to cover saved versions, replay, reordered scene identity, approval hash checks, source brief conflicts, proposal isolation, and stale proposal rejection. Production build and typecheck passed, as did all 18 existing unit tests and the isolated Atlas integration check. Owner browser verification remains pending.
