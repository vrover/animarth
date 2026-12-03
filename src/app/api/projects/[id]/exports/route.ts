import {start} from 'workflow/api';
import {isUuid, object, ProjectError} from '../../../../../lib/projects';
import {getDatabase} from '../../../../../server/db/server';
import {acceptExport, dispatchExport, exportItem, getQueuedExport, listExports} from '../../../../../server/export-jobs';
import {handle, mutation, requireId, response} from '../../../../../server/project-http';
import {exportVideo} from '../../../../../workflows/export-video';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    return response(await listExports(await getDatabase(), ownerId, id));
  });
}

export async function POST(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const {body, key} = await mutation(request);
    const input = object(body, ['versionId', 'narrationJobId', 'captionVersions', 'visualRevision', 'resume']);
    const connection = await getDatabase();
    async function accept() {
      if (isUuid(input.resume) && Object.keys(input).length === 1) return getQueuedExport(connection, ownerId, id, input.resume);
      const {versionId, narrationJobId, captionVersions} = input;
      if (input.resume !== undefined || !isUuid(versionId) || !isUuid(narrationJobId) || !Array.isArray(captionVersions) ||
          captionVersions.length < 3 || captionVersions.length > 8 ||
          captionVersions.some(n => typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0)) {
        throw new ProjectError('VALIDATION_FAILED', 'Review the latest narrated preview before exporting.');
      }
      const rev=input.visualRevision;
      if (rev!==undefined && (typeof rev!=='number' || !Number.isSafeInteger(rev) || rev<0)) throw new ProjectError('VALIDATION_FAILED','Invalid visual revision.');
      return acceptExport(connection, ownerId, id, {versionId, narrationJobId, captionVersions,...(rev ? {visualRevision:rev} : {})}, key);
    }
    const job = await accept();
    await dispatchExport(connection, job, () => start(exportVideo, [job._id]));
    return response(exportItem(job), job.state === 'ready' ? 200 : 202, {'Retry-After': '3'});
  });
}
