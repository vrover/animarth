import {validateBrief, ProjectError} from '../../../lib/projects';
import {getDatabase} from '../../../server/db/server';
import {ownerRepositories} from '../../../server/db/repositories';
import {saveProject} from '../../../server/projects';
import {handle, mutation, response, decodeCursor, encodeCursor} from '../../../server/project-http';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  return handle(request, async ownerId => {
    const {key, body} = await mutation(request);
    const result = await saveProject(await getDatabase(), ownerId, key, validateBrief(body));
    return response(result.project, result.status, {Location: `/api/projects/${result.project.id}`, ...(result.replayed ? {'Idempotency-Replayed': 'true'} : {})});
  });
}
export async function GET(request: Request) {
  return handle(request, async ownerId => {
    const url = new URL(request.url); const limit = Number(url.searchParams.get('limit') ?? 20);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new ProjectError('VALIDATION_FAILED', 'Invalid page size.');
    const {db} = await getDatabase();
    const result = await ownerRepositories(db, ownerId).projects.list({limit, after: decodeCursor(ownerId, url.searchParams.get('cursor'))});
    return response(result.items.map(p => ({id: p._id, title: p.title, language: p.language, currentRevisionNumber: p.currentRevisionNumber, lastActivityAt: p.lastActivityAt, displayStage: 'Brief'})), 200, {}, {nextCursor: result.next ? encodeCursor(ownerId, result.next.lastActivityAt, result.next.id) : null});
  });
}
