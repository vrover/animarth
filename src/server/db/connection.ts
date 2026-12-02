import {createHash} from 'node:crypto';
import {MongoClient, type Db} from 'mongodb';

export type DatabaseConfig = {uri: string; name: string};
export type DatabaseConnection = {client: MongoClient; db: Db};

export function readDatabaseConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  const uri = env.MONGODB_URI?.trim();
  const name = env.MONGODB_DB_NAME?.trim();
  if (!uri || !/^mongodb(?:\+srv)?:\/\//.test(uri) || !name || /[\/\\. "$*<>:|?\0]/.test(name) || Buffer.byteLength(name) > 63) {
    throw new Error('Database configuration is missing or invalid. Check MONGODB_URI and MONGODB_DB_NAME.');
  }
  return {uri, name};
}

export async function connectDatabase(config: DatabaseConfig): Promise<DatabaseConnection> {
  const client = new MongoClient(config.uri, {
    maxPoolSize: 5, minPoolSize: 0, maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000, waitQueueTimeoutMS: 8000,
  });
  try {
    await client.connect();
    return {client, db: client.db(config.name)};
  } catch {
    await client.close();
    throw new Error('Database connection unavailable. Check Atlas access and configuration.');
  }
}

export function createConnectionManager(connect = connectDatabase) {
  const entries = new Map<string, Promise<DatabaseConnection>>();
  return {
    get(config: DatabaseConfig) {
      const key = createHash('sha256').update(JSON.stringify(config)).digest('hex');
      const existing = entries.get(key);
      if (existing) return existing;
      const value = connect(config);
      entries.set(key, value);
      void value.catch(() => {if (entries.get(key) === value) entries.delete(key);});
      return value;
    },
    async close() {
      const values = [...entries.values()];
      entries.clear();
      await Promise.all(values.map(async value => {try {await (await value).client.close();} catch { /* Failed connection already closed. */ }}));
    },
  };
}
