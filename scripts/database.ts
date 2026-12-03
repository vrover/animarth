import {connectDatabase, readDatabaseConfig} from '../src/server/db/connection';
import {applyFoundation, inspectSchema} from '../src/server/db/migrations';
import {foundationMigration} from '../src/server/db/schema';
import {projectMigration} from '../src/server/db/project-schema';
import {planningMigration} from '../src/server/db/planning-schema';
import {storyboardMigration} from '../src/server/db/storyboard-schema';
import {narrationMigration} from '../src/server/db/narration-schema';
import {captionMigration} from '../src/server/db/caption-schema';
import {exportMigration} from '../src/server/db/export-schema';

const mode = process.argv[2];
if (!['plan', 'migrate', 'check'].includes(mode)) throw new Error('Usage: database.ts plan|migrate|check');
let connection: Awaited<ReturnType<typeof connectDatabase>> | undefined;
try {
  connection = await connectDatabase(readDatabaseConfig());
  for (const migration of [foundationMigration, projectMigration, planningMigration, storyboardMigration, narrationMigration, captionMigration, exportMigration]) {
    const report = mode === 'migrate' ? await applyFoundation(connection.db, migration) : await inspectSchema(connection.db, migration);
    console.log(JSON.stringify({mode, ...report}, null, 2));
    if (report.issues.length || (mode === 'check' && (!report.recorded || report.changes.length))) {process.exitCode = 1; break;}
  }
} catch (error) {
  // Database driver errors can contain keys, document values and server addresses.
  console.error(error instanceof Error && error.constructor === Error ? error.message : 'Database operation failed. Check connectivity, permissions and conflicting schema; credentials and documents are not printed.');
  process.exitCode = 1;
} finally {await connection?.client.close();}
