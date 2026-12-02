import 'server-only';
import {createConnectionManager, readDatabaseConfig} from './connection';

const state = globalThis as typeof globalThis & {animarthDatabase?: ReturnType<typeof createConnectionManager>};
const manager = state.animarthDatabase ??= createConnectionManager();

export function getDatabase() {return manager.get(readDatabaseConfig());}
