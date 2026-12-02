import 'server-only';
import {randomUUID, createHmac, timingSafeEqual} from 'node:crypto';
import {getOwnerAccess} from './auth/access';
import {ProjectError, isUuid} from '../lib/projects';

export function response(data: unknown, status = 200, extra: Record<string, string> = {}, meta: object = {}) {
  return Response.json({data, meta: {requestId: randomUUID(), schemaVersion: 1, ...meta}}, {status, headers: {'Cache-Control': 'private, no-store', ...extra}});
}
export async function handle(request: Request, work: (ownerId: string) => Promise<Response>) {
  try {
    const access = await getOwnerAccess(request.headers);
    if (access.status !== 'allowed') throw new ProjectError(access.status === 'denied' ? 'OWNER_ACCESS_DENIED' : access.status === 'unavailable' ? 'DEPENDENCY_UNAVAILABLE' : 'UNAUTHENTICATED', 'Please sign in with the owner account or retry if sign-in is unavailable.', access.status === 'denied' ? 403 : access.status === 'unavailable' ? 503 : 401);
    return await work(access.owner._id);
  } catch (error) {
    const e = error instanceof ProjectError ? error : new ProjectError('DEPENDENCY_UNAVAILABLE', 'Could not complete the request. Your edits are preserved; please retry.', 503);
    return Response.json({error: {code: e.code, message: e.message, retryable: e.status === 503}, meta: {requestId: randomUUID(), schemaVersion: 1}}, {status: e.status, headers: {'Cache-Control': 'private, no-store'}});
  }
}
export async function mutation(request: Request) {
  if (request.headers.get('origin') !== new URL(process.env.BETTER_AUTH_URL!).origin) throw new ProjectError('ORIGIN_REJECTED', 'Save from the application only.', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') throw new ProjectError('INVALID_JSON', 'Expected JSON.', 400);
  const key = request.headers.get('idempotency-key');
  if (!isUuid(key)) throw new ProjectError('IDEMPOTENCY_KEY_REQUIRED', 'A valid save key is required.', 400);
  const reader = request.body?.getReader();
  if (!reader) throw new ProjectError('INVALID_JSON', 'A request body is required.', 400);
  let size = 0; const chunks: Uint8Array[] = [];
  try {
    while (true) {const {value, done} = await reader.read(); if (done) break; size += value.length; if (size > 262144) {await reader.cancel(); throw new ProjectError('PAYLOAD_TOO_LARGE', 'The brief is too large.', 413);} chunks.push(value);}
  } finally {reader.releaseLock();}
  let body: unknown;
  try {body = JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {throw new ProjectError('INVALID_JSON', 'Invalid JSON.', 400);}
  return {key, body};
}
export function requireId(id: string) {if (!isUuid(id)) throw new ProjectError('NOT_FOUND', 'Project not found.', 404);}
const signature = (payload: string) => createHmac('sha256', process.env.BETTER_AUTH_SECRET!).update(payload).digest('base64url');
export function encodeCursor(ownerId: string, date: Date, id: string) {
  const payload = Buffer.from(JSON.stringify({ownerId, date: date.toISOString(), id})).toString('base64url');
  return `${payload}.${signature(payload)}`;
}
export function decodeCursor(ownerId: string, value: string | null) {
  if (!value) return undefined;
  try {
    if (value.length > 1000) throw new Error();
    const parts = value.split('.'); const [payload, sig] = parts; const expected = signature(payload);
    if (parts.length !== 2 || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw new Error();
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (data.ownerId !== ownerId || !isUuid(data.id) || !Number.isFinite(Date.parse(data.date))) throw new Error();
    return {lastActivityAt: new Date(data.date), id: data.id};
  } catch {throw new ProjectError('INVALID_CURSOR', 'Reload the project list.', 400);}
}
