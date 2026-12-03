import {object} from '../../../../../../lib/projects';
import {illustrateScene} from '../../../../../../server/editorial-art';
import {getDatabase} from '../../../../../../server/db/server';
import {handle,mutation,requireId,response} from '../../../../../../server/project-http';
import {visualProject} from '../../../../../../server/visual-assets';

export const maxDuration=120;
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  return handle(request,async owner=>{
    const {id}=await params;
    requireId(id);
    const input=object((await mutation(request)).body,['versionId','sceneId']);
    const {db}=await getDatabase();
    await illustrateScene(db,owner,id,input.versionId,input.sceneId);
    const project=await visualProject(db,owner,id);
    return response({assets:project.visualAssets ?? [],cut:project.visualCut ?? null});
  });
}
