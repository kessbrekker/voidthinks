import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function calculateVersion(base: string, messages: string[]) {
  if (!/^\d+\.\d+\.\d+$/.test(base)) throw new Error('Release baseVersion must be MAJOR.MINOR.PATCH');
  let [major, minor, patch] = base.split('.').map(Number);
  for (const message of messages) {
    const subject = message.trim().split(/\r?\n/)[0];
    if (/^[a-z][\w-]*(?:\([^\r\n)]+\))?!:/i.test(subject) || /^BREAKING(?: CHANGE|-CHANGE):/m.test(message)) {
      major++; minor = 0; patch = 0;
    } else if (/^feat(?:\([^\r\n)]+\))?:/i.test(subject)) {
      minor++; patch = 0;
    } else {
      // Every other non-merge commit gets a patch, including legacy messages.
      patch++;
    }
  }
  return `${major}.${minor}.${patch}`;
}

export function getRelease(cwd = process.cwd()) {
  const git = (args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const { baseVersion, baseCommit } = JSON.parse(readFileSync(resolve(cwd, 'release.config.json'), 'utf8'));
  const head = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || 'HEAD';
  try {
    const commit = git(['rev-parse', '--short=8', head]);
    // Missing history must fail rather than silently reset a published version.
    git(['merge-base', '--is-ancestor', baseCommit, head]);
    const messages = git(['log', '--reverse', '--topo-order', '--no-merges', '--format=%B%x00', `${baseCommit}..${head}`]).split('\0').map(value => value.trim()).filter(Boolean);
    return { version: calculateVersion(baseVersion, messages), commit };
  } catch {
    if (process.env.APP_VERSION && /^\d+\.\d+\.\d+$/.test(process.env.APP_VERSION)) {
      return { version: process.env.APP_VERSION, commit: head === 'HEAD' ? 'archive' : head.slice(0, 8) };
    }
    throw new Error('Release history is unavailable. Fetch full Git history (fetch-depth: 0), or set APP_VERSION for a source archive.');
  }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/scripts/release-version.ts')) {
  const release = getRelease();
  process.stdout.write(`v${release.version} · ${release.commit}\n`);
}
