import {getDatabase} from '../../../../../server/db/server';
import {revisionHistory} from '../../../../../server/projects';
import {handle, response, requireId} from '../../../../../server/project-http';
export async function GET(request: Request, {params}: {params: Promise<{id: string}>}) {
  return handle(request, async ownerId => {const {id} = await params; requireId(id); const rows = await revisionHistory((await getDatabase()).db, ownerId, id); return response(rows.map(r => ({id: r._id, number: r.number, createdAt: r.createdAt, title: r.content.title})));});
}
