import 'server-only';
import {betterAuth} from 'better-auth';
import {mongodbAdapter} from '@better-auth/mongo-adapter';
import {getDatabase} from '../db/server';
import {assertAuthIndexes} from '../db/migrations';
import {readAuthConfig, type AuthConfig} from './config';
import {authOptions} from './options';
import {ownerStore} from './owner-store';

async function initialize(config: AuthConfig) {
  const {client, db} = await getDatabase();
  try {
    await assertAuthIndexes(db);
    const owners = ownerStore(db, config.ownerEmail);
    const auth = betterAuth({...authOptions(config, owners), database: mongodbAdapter(db, {client})});
    await auth.$context;
    return {auth, owners, client};
  } catch {
    throw new Error('Authentication storage is unavailable.');
  }
}

const globalAuth = globalThis as typeof globalThis & {animarthAuth?: {config: string; value: ReturnType<typeof initialize>}};
export function getAuthService() {
  const config = readAuthConfig();
  if (!config) throw new Error('Authentication is not configured.');
  const key = JSON.stringify(config); // Internal only; never logged or sent to client.
  if (!globalAuth.animarthAuth || globalAuth.animarthAuth.config !== key) {
    const value = initialize(config);
    globalAuth.animarthAuth = {config: key, value};
    value.catch(() => {if (globalAuth.animarthAuth?.value === value) delete globalAuth.animarthAuth;});
  }
  return globalAuth.animarthAuth.value;
}
