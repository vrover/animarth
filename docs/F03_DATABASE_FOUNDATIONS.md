# F03 — database foundations

Date: 2 December 2026. Status: Complete. Owner reports browser flows working; agent applied and checked the migration.

## Delivered

- Shared MongoDB connection manager used by authentication and application repositories. Concurrent callers share initialization; failed initialization can be retried. Warm requests reuse a bounded pool rather than opening a client per request. Database configuration failures do not print credentials.
- Versioned `0001-foundation` migration with a checksum ledger (`schemaMigrations`) and exclusive migration lock (`schemaMigrationLocks`). Planning/checking is read-only. Applying is explicit and replayable; an interrupted apply can be rerun after the lock is safely released.
- Strict validators for `owners` and the `projects` metadata envelope, including UUIDs, version/timestamps, required ownership fields, Hindi/English enum, revision pointers and media lifecycle fields. Validation does not itself enforce cross-document references or language immutability; F07/F08 writers will enforce those invariants.
- Named auth, owner and project-list indexes. Existing equivalent indexes may be reused; incompatible indexes and validators are reported, never silently dropped. Existing invalid records and duplicate keys block migration before application schema changes. The migration does not rewrite documents, reset the owner or remove auth sessions.
- Authentication now checks required indexes instead of creating application-managed indexes during service startup. Better Auth retains ownership of its own document schemas and adapter behavior. **Run the migration before restarting the app against a fresh or incomplete database.**
- Owner-scoped project lookup and stable `(lastActivityAt, _id)` pagination, with bounded page size and validated identifiers/cursors. No arbitrary caller filters or write methods are exposed. `getOwnerRepositories()` obtains the owner from server-side authentication. Future API routes must derive repository owner IDs from `getOwnerAccess`, never browser input.
- A transaction helper with snapshot reads, majority writes and guaranteed session cleanup. Transaction callbacks must contain only sequential DB operations because the driver can retry them.

This feature establishes `owners`, `projects` and auth constraints. Revisions/commands arrive with F07/F08; jobs with F05; media and publishing collections with the features that use them. No project-creation UI or API is enabled by F03, and no R2/provider integration is included.

## Commands

Agent/operator reference only; the owner is not asked to run commands. Commands read the existing ignored `.env.local`; no new credential is needed.

```powershell
npm run db:plan
npm run db:migrate
npm run db:check
```

| Command | Behavior |
| --- | --- |
| `db:plan` | Read-only preflight; prints proposed changes and issues without record values or credentials. Pending changes are expected before the first migration |
| `db:migrate` | Acquires a migration lock, checks data/index compatibility, creates required collections/indexes, applies validators, verifies the result and records the migration checksum |
| `db:check` | Read-only verification; exits nonzero for missing migration history, schema drift or missing constraints |

Success after applying is `recorded: true`, `issues: []`, `changes: []`. Before the first apply, `recorded: false` with proposed changes is normal. A valid checksum alone is insufficient: check also inspects actual validators/indexes.

Migration operations are individually durable, not one atomic DDL transaction. A failure leaves no completed ledger entry until all constraints pass. Rerunning resumes compatible partial work. A process crash can leave a lock: do not delete it while another migration might still be running. Report the lock issue and confirm the runner has stopped before an administrator removes the specific stale lock. There is no automatic lock expiry that could permit two active migrators.

If existing documents, indexes or validators conflict, stop and share the safe issue text. Do not delete/recreate the database or reset the owner to get past the check. Future schema changes should be new migrations, not edits to the applied definition.

## Verification update — 2 December 2026

The owner reported browser flows working. The agent subsequently applied 0001-foundation and verified it with no issues or pending changes. 0002-project-drafts was also applied and checked. Automated Atlas tests now verify real transactional project persistence, concurrency conflicts and immutable revisions; isolated test records were removed.

The current automated suite has 18 passing unit tests and a passing production build/typecheck. No manual browser testing was performed by the agent. Browser-only scenarios for the next milestone are in [F07/F08](F07_F08_PROJECT_DRAFTS.md). The agent handles all migrations, terminal commands and automated verification.

## References

[DB design](DB_DESIGN.md), [MongoDB connection pools](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/connection-pools/), [MongoDB transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/).
