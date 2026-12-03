import {isUuid, object, ProjectError} from '../../../../../../lib/projects';
import {getDatabase} from '../../../../../../server/db/server';
import {saveCaptionCorrection} from '../../../../../../server/narration-jobs';
import {handle, mutation, requireId, response} from '../../../../../../server/project-http';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function POST(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const {body, key} = await mutation(request);
    const {versionId, sceneId, jobId, expectedVersion, cues} = object(body, ['versionId', 'sceneId', 'jobId', 'expectedVersion', 'cues']);
    if (!isUuid(versionId) || !isUuid(sceneId) || !isUuid(jobId) ||
        typeof expectedVersion !== 'number' || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
      throw new ProjectError('VALIDATION_FAILED', 'Choose a timed scene and a valid caption version.');
    }
    return response(await saveCaptionCorrection(await getDatabase(), ownerId, id, {versionId, sceneId, jobId, expectedVersion, cues}, key));
  });
}
