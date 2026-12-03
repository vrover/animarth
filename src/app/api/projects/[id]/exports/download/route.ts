import {isUuid, ProjectError} from '../../../../../../lib/projects';
import {getDatabase} from '../../../../../../server/db/server';
import {signExportDownload} from '../../../../../../server/export-jobs';
import {handle, requireId} from '../../../../../../server/project-http';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const search = new URL(request.url).searchParams;
    const job = search.get('job');
    const file = search.get('file');
    if (!isUuid(job) || (file !== 'video' && file !== 'cover')) throw new ProjectError('NOT_FOUND', 'Download not found.', 404);
    const url = await signExportDownload(await getDatabase(), ownerId, id, job, file);
    return new Response(null, {status: 303, headers: {Location: url, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer'}});
  });
}
