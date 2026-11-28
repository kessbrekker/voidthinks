import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, relative } from 'node:path';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.ico': 'image/x-icon', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const manifest = {}, files = {};
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else {
      const bytes = await readFile(path);
      const content = bytes.toString('base64');
      const hash = createHash('sha256').update(content + extname(path).slice(1)).digest('hex').slice(0, 32);
      manifest['/' + relative('out', path).replaceAll('\\', '/')] = { hash, size: bytes.length };
      files[hash] = { content, type: types[extname(path)] || 'application/octet-stream' };
    }
  }
}
await walk('out');
await mkdir('.deploy', { recursive: true });
await writeFile('.deploy/assets.json', JSON.stringify({ manifest, files }));
await writeFile('.deploy/manifest.json', JSON.stringify(manifest));
console.log(`Prepared ${Object.keys(manifest).length} static assets.`);
