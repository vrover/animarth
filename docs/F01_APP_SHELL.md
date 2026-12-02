# F01 — application shell

Implemented and accepted: 2 December 2026. Status: Complete. The owner accepted the shell and application typography before authorizing F02. F02 now protects these routes; see [authentication evidence](F02_AUTHENTICATION.md).

## Delivered

- Next.js App Router added alongside the existing Remotion sample. `/` redirects to `/projects`; `/usage` and `/settings` are working navigation destinations with honest unconnected states. Unknown routes have a return-to-projects page.
- Responsive sidebar/mobile navigation, shared tokens, configurable brand name/initial, page headers, buttons, badges and empty states. Generic examples are explanatory content, not saved projects or clickable generation shortcuts.
- Workflow guide uses native modal dialog semantics, keyboard navigation, Escape dismissal and focus restoration. Skip link, visible focus, labeled navigation and active-page indication are provided.
- Proposed application font: bundled Inter, with bundled Noto Sans Devanagari for Hindi. Settings displays both samples for review. Fonts require no Google Fonts request or build-time download. Existing video font configuration is unchanged.
- New project is disabled with explanatory text. No fake usage, identity, connection status, AI generation or saved-project counts are shown. The preview explicitly identifies itself as development work.
- `/generated/*` is blocked by `src/proxy.ts` so local Remotion sample media cannot be served by the app. The Remotion sample still uses its separate asset server.

The app structure follows the [Next.js App Router installation documentation](https://nextjs.org/docs/app/getting-started/installation). Version 16.4.6 is pinned in the lockfile. No generated Stitch HTML scripts or CDN dependencies were copied into the app.

## Run and review

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:3000`. Review Projects on desktop/mobile, open and dismiss the workflow guide, navigate to Usage and Settings, and review the English/Hindi application type samples. The server binds to loopback; authentication is F02 work and this preview should not be publicly deployed.

```powershell
npm run typecheck
npm test
npm run build
# Once per machine if using Playwright's browser:
npx playwright install chromium
npm run test:ui
```

`test:ui` starts and stops a production server on port 3100; build first. An existing compatible Chromium can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. This session used the installed Remotion headless Chromium. No browser download was required. Tests write screenshots to ignored `artifacts/f01/` and failure traces to ignored `test-results/`.

## Verification evidence

All checks below run locally; no hosted deployment or AI-provider request is implied.

| Check | Result |
| --- | --- |
| `npm run build` | Passed; Projects, Usage and Settings statically generated; media-blocking proxy included |
| `npm run typecheck` | Passed |
| `npm test` | Existing two caption/alignment tests passed |
| Browser behavior | Navigation/reload, disabled creation, dialog focus and Escape, and unknown-page return checked by `tests/ui/shell.spec.ts` |
| Responsive/font checks | Projects, Usage and Settings at 1440, 390 and 320px; no horizontal overflow; bundled Inter and Hindi font checks |
| Media boundary | `/generated/narration.mp3` and `/.env.local` return 404 |
| Visual review | Desktop Projects and mobile Settings screenshots inspected; Hindi text readable. Owner approval remains pending |
| `npm run sample:verify` | Passed for existing 42.133-second, 1080 × 1920, 30 fps H.264/AAC export, five scenes and 26 captions |
| `npm run sample:render -- --stills-only` | Five sample stills rendered successfully after dependency update; no resynthesis or full MP4 rerender |
| Dependency installation audit | Zero reported vulnerabilities after scoped `ws` patch |

The first media verification attempt could not launch ffprobe in the sandbox; the same command passed with local process execution enabled. The first browser run had an incorrect assumption about reverse-tab wrapping through browser chrome; the test now verifies forward/backward movement between dialog controls plus Escape/focus restoration.

Remotion pins `ws` 8.21.0, which npm reported as vulnerable. A scoped override to 8.23.0 resolves that advisory without downgrading Remotion; keep this override until the renderer adopts a patched version. Sample still rendering verifies the affected renderer/browser connection remains functional. Review the override during future Remotion upgrades.

## Remaining work

Owner review of the app font and shell is accepted (O01 closed). The unauthenticated preview description above records F01's original verification state; F02 now requires owner sign-in. Forms, status transitions and cleanup confirmations will be introduced in the features that use them. No generation backend, project persistence, publishing connection or deployment is claimed.

Next: F02 Better Auth owner sign-in, followed by the Atlas/R2/job foundations and hosted sample validation. See [project status](PROJECT_STATUS.md) for live feature progress.
