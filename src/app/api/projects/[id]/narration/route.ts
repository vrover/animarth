import {start} from 'workflow/api';
import {isUuid, object, ProjectError} from '../../../../../lib/projects';
import {getDatabase} from '../../../../../server/db/server';
import {handle, mutation, requireId, response} from '../../../../../server/project-http';
import {acceptNarration, dispatchNarration, latestNarration, narrationStatus} from '../../../../../server/narration-jobs';
import {narrateStoryboard} from '../../../../../workflows/narrate-storyboard';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    const version = new URL(request.url).searchParams.get('version');
    requireId(id);
    if (!isUuid(version)) throw new ProjectError('VALIDATION_FAILED', 'Choose a storyboard version.');
    return response(await latestNarration(await getDatabase(), ownerId, id, version));
  });
}

export async function POST(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const {body, key} = await mutation(request);
    const {versionId} = object(body, ['versionId']);
    if (!isUuid(versionId)) throw new ProjectError('VALIDATION_FAILED', 'Choose an approved storyboard version.');
    const db = await getDatabase();
    const job = await acceptNarration(db, ownerId, id, versionId, key);
    await dispatchNarration(db, job, () => start(narrateStoryboard, [job._id]));
    return response(await narrationStatus(db, job), 202, {'Retry-After': '3'});
  });
}
