<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project delivery and testing

- Group related features into meaningful browser-testable milestones and proceed without requesting permission for each feature. Maintain docs/PROJECT_STATUS.md.
- Run terminal commands, database migrations and automated checks yourself; give the owner browser-only manual scenarios.
- The owner performs manual testing. Do not perform manual browser/UI testing or exploratory live acceptance checks after feature development. Run appropriate automated checks and provide concrete manual scenarios with expected results for the owner.
- Record user-reported acceptance separately from automated evidence. Do not mark a pending manual scenario passed yourself.
- Keep credentials, cookies, generated media and local test artifacts out of Git.
