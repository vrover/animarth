import type {NextConfig} from 'next';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withWorkflow} from 'workflow/next';
import {renderWorkerFiles} from './src/config/render-worker';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  logging: {incomingRequests: false},
  outputFileTracingIncludes: {'/.well-known/workflow/v1/flow': renderWorkerFiles},
  turbopack: {root: path.dirname(fileURLToPath(import.meta.url))},
};

export default withWorkflow(config);
