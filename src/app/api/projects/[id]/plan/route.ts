import {start} from 'workflow/api';
import {isUuid, object, ProjectError} from '../../../../../lib/projects';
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
    const input = object(body, ['expectedRevisionId']);
    if (!isUuid(input.expectedRevisionId)) throw new ProjectError('VALIDATION_FAILED', 'Expected revision is required.');
    const database = await getDatabase();
    const job = await acceptPlan(database, ownerId, id, input.expectedRevisionId, key);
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
