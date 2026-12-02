import type {NextConfig} from 'next';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withWorkflow} from 'workflow/next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  logging: {incomingRequests: false},
  turbopack: {root: path.dirname(fileURLToPath(import.meta.url))},
};

export default withWorkflow(config);
