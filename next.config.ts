import type { NextConfig } from 'next';
import { execFileSync } from 'node:child_process';

function releaseVersion() {
  const commit = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
  if (commit && /^[a-f0-9]{7,40}$/i.test(commit)) return commit.slice(0, 8);
  try {
    return execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    // Source archives without Git still get a unique build identifier.
    return `build-${Date.now().toString(36)}`;
  }
}

const config: NextConfig = {
  output: 'export', images: { unoptimized: true }, poweredByHeader: false, devIndicators: false,
  env: { NEXT_PUBLIC_APP_VERSION: releaseVersion() },
};
export default config;
