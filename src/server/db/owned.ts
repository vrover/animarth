import 'server-only';
import {requireOwner} from '../auth/access';
import {getDatabase} from './server';
import {ownerRepositories} from './repositories';

// Page/server-action entry point. API routes use getOwnerAccess first, then
// construct repositories from access.owner._id, never request parameters.
export async function getOwnerRepositories() {
  const access = await requireOwner();
  const connection = await getDatabase();
  return ownerRepositories(connection.db, access.owner._id);
}
