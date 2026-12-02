import type {NextConfig} from 'next';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  logging: {incomingRequests: false},
  turbopack: {root: path.dirname(fileURLToPath(import.meta.url))},
};

export default config;
