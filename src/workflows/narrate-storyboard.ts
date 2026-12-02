import {getDatabase} from '../server/db/server';
import {narrateScene, prepareNarration} from '../server/narration-jobs';

export async function narrateStoryboard(jobId: string) {
  'use workflow';
  const count = await prepareNarrationStep(jobId);
  for (let index = 0; index < count; index++) {
    if (!await narrateSceneStep(jobId, index)) break;
  }
}

async function prepareNarrationStep(jobId: string) {
  'use step';
  return prepareNarration(await getDatabase(), jobId);
}
async function narrateSceneStep(jobId: string, index: number) {
  'use step';
  return narrateScene(await getDatabase(), jobId, index);
}

// A failed process may have already submitted a paid request. Only explicit recovery can restart.
prepareNarrationStep.maxRetries = 0;
narrateSceneStep.maxRetries = 0;
