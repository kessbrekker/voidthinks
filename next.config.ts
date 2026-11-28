import type { NextConfig } from 'next';
import { getRelease } from './scripts/release-version';

const release = getRelease();

const config: NextConfig = {
  output: 'export', images: { unoptimized: true }, poweredByHeader: false, devIndicators: false,
  env: { NEXT_PUBLIC_APP_VERSION: release.version, NEXT_PUBLIC_APP_COMMIT: release.commit },
};
export default config;
