import type { NextConfig } from 'next';
import { getRelease } from './scripts/release-version';

const release = getRelease();

const config: NextConfig = {
  output: 'export', images: { unoptimized: true }, poweredByHeader: false, devIndicators: false,
  env: { NEXT_PUBLIC_APP_VERSION: release.version, NEXT_PUBLIC_APP_COMMIT: release.commit },
  ...(process.env.NODE_ENV === 'development' ? { async rewrites() { return [{ source: '/api/community/:path*', destination: 'https://void.netherite.me/api/community/:path*' }]; } } : {}),
};
export default config;
