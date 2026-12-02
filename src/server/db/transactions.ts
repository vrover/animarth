import type {ClientSession} from 'mongodb';
import type {DatabaseConnection} from './connection';

// Driver may retry this callback. Keep it DB-only; no provider calls or parallel operations.
export async function withDatabaseTransaction<T>(connection: DatabaseConnection, work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = connection.client.startSession();
  try {
    return await session.withTransaction(() => work(session), {
      readConcern: {level: 'snapshot'}, writeConcern: {w: 'majority'}, readPreference: 'primary', maxCommitTimeMS: 10_000,
    });
  } finally {await session.endSession();}
}
