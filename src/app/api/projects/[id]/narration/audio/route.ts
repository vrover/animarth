import {isUuid, ProjectError} from '../../../../../../lib/projects';
import {getDatabase} from '../../../../../../server/db/server';
import {handle, requireId} from '../../../../../../server/project-http';
import {getNarrationAudio} from '../../../../../../server/narration-jobs';

type Context = {params: Promise<{id: string}>};
export const runtime = 'nodejs';

export async function GET(request: Request, {params}: Context) {
  return handle(request, async ownerId => {
    const {id} = await params;
    requireId(id);
    const query = new URL(request.url).searchParams;
    const version = query.get('version');
    const scene = query.get('scene');
    const job = query.get('job');
    if (!isUuid(version) || !isUuid(scene) || !isUuid(job)) throw new ProjectError('NOT_FOUND', 'Audio was not found.', 404);
    const range = request.headers.get('range');
    if (range && !/^bytes=(?:\d{1,16}-\d{0,16}|-\d{1,16})$/.test(range)) return new Response(null, {status: 416});
    const url = await getNarrationAudio(await getDatabase(), ownerId, id, version, job, scene);
    const upstream = await fetch(url, {cache: 'no-store', headers: range ? {Range: range} : {}, signal: request.signal});
    const headers = new Headers({'Cache-Control': 'private, no-store', 'Content-Type': 'audio/mpeg'});
    for (const field of ['content-range', 'content-length', 'accept-ranges']) {
      const value = upstream.headers.get(field);
      if (value) headers.set(field, value);
    }
    if (upstream.status === 416) {
      await upstream.body?.cancel();
      headers.delete('content-length');
      return new Response(null, {status: 416, headers});
    }
    if (!upstream.ok) {
      await upstream.body?.cancel();
      throw new ProjectError('AUDIO_UNAVAILABLE', 'The stored audio is unavailable.', 503);
    }
    return new Response(upstream.body, {status: upstream.status, headers});
  });
}
