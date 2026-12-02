# Storyboard generation milestone

A saved Hindi or English brief can now produce a hook and scenes through Gemini's Interactions API. Each scene has narration, a supported motion graphics layout, visual direction, on-screen labels, and references to source notes when available. The app shows job progress and saves the result for reopening.

## Execution and storage

- MongoDB stores each planning job and the saved revision it uses. A transaction reserves one active planning slot per owner. A repeated request key returns its existing job.
- Vercel Workflow runs the planner outside the browser request. Queued dispatch can be resumed from the same brief. An atomic job claim means only one worker can call Gemini. A timed-out job releases its slot on the next status check or generation request.
- Gemini requests are stateless with `store:false`. The adapter validates layout IDs, scene count, text bounds, and source references before saving. Available token counts, reported model, interaction ID, and prompt version are stored with the job.
- Gemini HTTP 503 capacity responses retry up to twice with a short backoff and honor `Retry-After` within the total request budget. If Gemini remains unavailable, the job keeps the brief and shows a specific message. Quota failures and ambiguous network failures remain separate.
- The owner confirmed a live storyboard with Gemini 3.5 Flash-Lite, which is now the default. A failed plan can be retried explicitly with Gemini 3.8 Flash. The new job records its selected model and uses the same saved brief and Gemini project.
- The result lives on the planning job so it can never replace the user's brief. Editing the brief makes an older result visibly stale. Moving storyboard output into editable project revisions and exposing plan history are part of the editor milestone.
- The local queue is verified. Hosted dispatch, automatic reconciliation of missed dispatches, the storyboard editor, approvals, narration, preview, and rendering remain upcoming.

## Verification

- Atlas migration `0003-storyboard-planning` applied with no schema issues.
- Atlas integration check passed with a Gemini fixture. It covered concurrent acceptance, dispatch deduplication, one provider call, owner scoping, a newer brief staying current, and quota-error recovery. The check removed its isolated Atlas records.
- An actual local Workflow run dispatched and completed with a synthetic job ID. Gemini model metadata returned HTTP 200 for the configured model. A live storyboard request was left for owner browser testing to avoid spending provider credits during verification.
- Typecheck, the production build, and the existing 18 tests passed. Workflow dependency audit reported zero known vulnerabilities after scoped overrides.

## Browser scenarios

1. Open Projects and select a saved Hindi brief. Go to Storyboard and choose Generate storyboard. Check for progress, then a Hindi hook and scenes with narration and visual direction.
2. Start an English storyboard. Return to Projects, then reopen the same project to check that the app resumes showing its status or result.
3. Edit and save a brief that already has a storyboard. Expect its previous storyboard to be marked as using an older brief. Generate again to plan from the new revision.
4. Open one saved brief in two tabs and click Generate storyboard in both. Both tabs should converge on the same result. If Gemini reports a quota problem, the app should keep the brief and show the reason.
