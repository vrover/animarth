import {isUuid, object, ProjectError} from '../../../../../lib/projects';
import {getDatabase} from '../../../../../server/db/server';
import {handle, mutation, requireId, response} from '../../../../../server/project-http';
import {readProject} from '../../../../../server/projects';
import {editStoryboard, readStoryboard, type Edit} from '../../../../../server/storyboard-store';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const {db} = await getDatabase();
    const project = await readProject(db, ownerId, id);
    return response(await readStoryboard(db, {ownerId, projectId: id, briefRevisionId: project.currentRevisionId}));
  });
}

function parseEdit(raw: unknown): Edit {
  const action = object(raw, ['kind', 'jobId', 'versionId', 'content', 'hash']);
  if (action.kind === 'open' && isUuid(action.jobId)) return {kind: 'open', jobId: action.jobId};
  if (isUuid(action.versionId)) {
    if (action.kind === 'save' && action.content) return {kind: 'save', versionId: action.versionId, content: action.content};
    if (action.kind === 'apply' && isUuid(action.jobId)) return {kind: 'apply', versionId: action.versionId, jobId: action.jobId};
    if (action.kind === 'approve' && typeof action.hash === 'string' && /^[a-f0-9]{64}$/.test(action.hash)) {
      return {kind: 'approve', versionId: action.versionId, hash: action.hash};
    }
  }
  throw new ProjectError('VALIDATION_FAILED', 'Invalid storyboard action.');
}

export async function POST(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const {body, key} = await mutation(request);
    const input = object(body, ['briefRevisionId', 'action']);
    if (!isUuid(input.briefRevisionId)) throw new ProjectError('VALIDATION_FAILED', 'A brief revision is required.');
    const result = await editStoryboard(await getDatabase(), {ownerId, projectId: id, briefRevisionId: input.briefRevisionId}, key, parseEdit(input.action));
    return response(result);
  });
}
