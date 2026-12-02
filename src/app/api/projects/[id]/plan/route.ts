import {start} from 'workflow/api';
import {isUuid, object, ProjectError} from '../../../../../lib/projects';
import {alternatePlannerModel, defaultPlannerModel} from '../../../../../lib/storyboard';
import {getDatabase} from '../../../../../server/db/server';
import {handle, mutation, requireId, response} from '../../../../../server/project-http';
import {acceptPlan, dispatchPlan, latestPlan, toPlanStatus} from '../../../../../server/planning-jobs';
import {planStoryboard} from '../../../../../workflows/plan-storyboard';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function POST(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const {key, body} = await mutation(request);
    const input = object(body, ['expectedRevisionId', 'model', 'scene']);
    if (!isUuid(input.expectedRevisionId)) throw new ProjectError('VALIDATION_FAILED', 'Expected revision is required.');
    if (input.model !== undefined && input.model !== alternatePlannerModel && input.model !== defaultPlannerModel) {
      throw new ProjectError('VALIDATION_FAILED', 'Unsupported alternate planner model.');
    }
    let scene;
    if (input.scene !== undefined) {
      const target = object(input.scene, ['versionId', 'sceneId', 'direction']);
      if (!isUuid(target.versionId) || !isUuid(target.sceneId) || typeof target.direction !== 'string' || [...target.direction].length > 300) {
        throw new ProjectError('VALIDATION_FAILED', 'Choose a saved scene and keep your direction within 300 characters.');
      }
      scene = {versionId: target.versionId, sceneId: target.sceneId, direction: target.direction.trim().normalize('NFC')};
    }
    const database = await getDatabase();
    const job = await acceptPlan(database, ownerId, id, input.expectedRevisionId, key, input.model, scene);
    await dispatchPlan(database, job, () => start(planStoryboard, [job._id]));
    return response(toPlanStatus(job), 202, {Location: `/api/projects/${id}/plan?job=${job._id}${scene ? '&scene=1' : ''}`, 'Retry-After': '3'});
  });
}

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const query = new URL(request.url).searchParams;
    const jobId = query.get('job');
    if (jobId !== null) requireId(jobId);
    const job = await latestPlan(await getDatabase(), ownerId, id, jobId ?? undefined, query.get('scene') === '1');
    return response(job ? toPlanStatus(job) : null);
  });
}
