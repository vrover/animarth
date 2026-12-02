import 'server-only';

export function readAuthConfig() {
  const keys = ['OWNER_EMAIL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'MONGODB_URI', 'MONGODB_DB_NAME'] as const;
  if (keys.some(key => !process.env[key]?.trim())) return null;
  try {
    const url = new URL(process.env.BETTER_AUTH_URL!);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || process.env.BETTER_AUTH_SECRET!.length < 32 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.OWNER_EMAIL!) ||
      !process.env.GOOGLE_CLIENT_ID!.endsWith('.apps.googleusercontent.com') ||
      !/^mongodb(?:\+srv)?:\/\//.test(process.env.MONGODB_URI!)) return null;
    return {ownerEmail: process.env.OWNER_EMAIL!.trim().toLowerCase(), clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, secret: process.env.BETTER_AUTH_SECRET!, baseURL: url.origin, mongodbUri: process.env.MONGODB_URI!, databaseName: process.env.MONGODB_DB_NAME!};
  } catch { return null; }
}
export type AuthConfig = NonNullable<ReturnType<typeof readAuthConfig>>;
