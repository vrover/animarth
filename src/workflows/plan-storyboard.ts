import {getDatabase} from '../server/db/server';
import {executePlan} from '../server/planning-jobs';

export async function planStoryboard(jobId: string) {
  'use workflow';
  await generateStoryboardStep(jobId);
}

async function generateStoryboardStep(jobId: string) {
  'use step';
  await executePlan(await getDatabase(), jobId);
}

// Gemini has no recovery handle for stateless requests. Avoid duplicate charges on an uncertain call.
generateStoryboardStep.maxRetries = 0;
