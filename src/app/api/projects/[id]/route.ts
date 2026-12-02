import {object, isUuid, ProjectError, validateBrief} from '../../../../lib/projects';
import {getDatabase} from '../../../../server/db/server';
import {readProject, saveProject} from '../../../../server/projects';
import {handle, mutation, response, requireId} from '../../../../server/project-http';
type Context = {params: Promise<{id: string}>};
export async function GET(request: Request, context: Context) {
  return handle(request, async ownerId => {const {id} = await context.params; requireId(id); return response(await readProject((await getDatabase()).db, ownerId, id));});
}
export async function PATCH(request: Request, context: Context) {
  return handle(request, async ownerId => {
    const {id} = await context.params; requireId(id);
    const {key, body} = await mutation(request); const parsed = object(body, ['expectedRevisionId', 'changes']);
    if (!isUuid(parsed.expectedRevisionId)) throw new ProjectError('VALIDATION_FAILED', 'Expected revision is required.');
    const result = await saveProject(await getDatabase(), ownerId, key, validateBrief(parsed.changes), {id, expectedRevisionId: parsed.expectedRevisionId});
    return response({project: result.project}, result.status, result.replayed ? {'Idempotency-Replayed': 'true'} : {});
  });
}
