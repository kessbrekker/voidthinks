import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Cloudflare's direct asset upload API; no framework server is needed at runtime.
export async function deploy({ manifest, files }, request, accountId) {
  const resources = JSON.parse(await readFile(new URL('../cloudflare-resources.json', import.meta.url), 'utf8'));
  const name = 'voidthinks';
  const session = await request({ method: 'POST', path: `/accounts/${accountId}/workers/scripts/${name}/assets-upload-session`, body: { manifest } });
  let completion = session.result.jwt;
  for (const bucket of session.result.buckets) {
    const form = new FormData();
    for (const hash of bucket) {
      const asset = files[hash];
      if (!asset) throw new Error(`Missing asset: ${hash}`);
      form.append(hash, new Blob([asset.content], { type: asset.type }), hash);
    }
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/assets/upload?base64=true`, {
      method: 'POST', headers: { Authorization: `Bearer ${session.result.jwt}` }, body: form,
    });
    const uploaded = await response.json();
    if (!response.ok || !uploaded.success) throw new Error(`Asset upload failed: ${JSON.stringify(uploaded.errors)}`);
    if (uploaded.result?.jwt) completion = uploaded.result.jwt;
  }
  const metadata = {
    main_module: 'worker.js', compatibility_date: '2026-11-28',
    assets: { jwt: completion, config: { html_handling: 'auto-trailing-slash', not_found_handling: '404-page' } },
    bindings: [{ name: 'ASSETS', type: 'assets' }, { name: 'COMMUNITY_DB', type: 'd1', id: resources.communityDatabaseId }],
    keep_bindings: ['secret_text'],
    observability: { enabled: true, head_sampling_rate: 1, traces: { enabled: true, head_sampling_rate: .1 } },
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('worker.js', new Blob([await readFile(new URL('../worker.mjs', import.meta.url), 'utf8')], { type: 'application/javascript+module' }), 'worker.js');
  form.append('community-api.mjs', new Blob([await readFile(new URL('../community-api.mjs', import.meta.url), 'utf8')], { type: 'application/javascript+module' }), 'community-api.mjs');
  const uploaded = await request({ method: 'PUT', path: `/accounts/${accountId}/workers/scripts/${name}`, body: form });
  return { success: uploaded.success, worker: uploaded.result.id, version: uploaded.result.deployment_id };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in your environment.');
  const assets = JSON.parse(await readFile('.deploy/assets.json', 'utf8'));
  const request = async ({ method, path, body }) => {
    const headers = { Authorization: `Bearer ${token}` };
    const multipart = body instanceof FormData;
    if (!multipart) headers['Content-Type'] = 'application/json';
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, { method, headers, body: multipart ? body : JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(JSON.stringify(result.errors));
    return result;
  };
  console.log(await deploy(assets, request, account));
}
