import {sleep} from 'workflow';
import {getDatabase} from '../server/db/server';
import {advanceYoutube} from '../server/youtube-publish';
export async function publishYoutube(id:string){
  'use workflow';
  for(let i=0;i<16;i++){
    if(!await advance(id))return;
    await sleep('15s');
  }
}
async function advance(id:string){'use step';return advanceYoutube(await getDatabase(),id);}
advance.maxRetries=0;
