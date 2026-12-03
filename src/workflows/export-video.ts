import {getDatabase} from '../server/db/server';
import {executeExport} from '../server/export-jobs';

export async function exportVideo(id: string) {
  'use workflow';
  await renderVideoStep(id);
}
async function renderVideoStep(id: string) {
  'use step';
  await executeExport(await getDatabase(), id);
}

renderVideoStep.maxRetries = 0;
