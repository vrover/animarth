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
    const input = object(body, ['expectedRevisionId', 'model']);
    if (!isUuid(input.expectedRevisionId)) throw new ProjectError('VALIDATION_FAILED', 'Expected revision is required.');
    if (input.model !== undefined && input.model !== alternatePlannerModel && input.model !== defaultPlannerModel) {
      throw new ProjectError('VALIDATION_FAILED', 'Unsupported alternate planner model.');
    }
    const database = await getDatabase();
    const job = await acceptPlan(database, ownerId, id, input.expectedRevisionId, key, input.model);
    await dispatchPlan(database, job, () => start(planStoryboard, [job._id]));
    return response(toPlanStatus(job), 202, {Location: `/api/projects/${id}/plan?job=${job._id}`, 'Retry-After': '3'});
  });
}

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const jobId = new URL(request.url).searchParams.get('job');
    if (jobId !== null) requireId(jobId);
    const job = await latestPlan(await getDatabase(), ownerId, id, jobId ?? undefined);
    return response(job ? toPlanStatus(job) : null);
  });
}
