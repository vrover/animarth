import {sleep} from 'workflow';
import {getDatabase} from '../server/db/server';
import {advanceYoutube} from '../server/youtube-publish';
export async function publishYoutube(id:string){
  'use workflow';
  for(let i=0;i<16;i++){
    if (!await advanceYoutubeStep(id)) return;
    await sleep('15s');
  }
}
async function advanceYoutubeStep(id: string) {
  'use step';
  return advanceYoutube(await getDatabase(), id);
}

advanceYoutubeStep.maxRetries = 0;
