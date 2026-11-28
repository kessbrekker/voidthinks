import { readFile } from 'node:fs/promises';

// Short-lived upload credentials arrive through hidden stdin and never touch disk.
process.stdin.setRawMode?.(true);
process.stdin.resume();
process.stderr.write('Ready for upload session on stdin.\n');
let input = '';
for await (const chunk of process.stdin) {
  input += chunk.toString();
  if (/[\r\n]/.test(input)) break;
}
process.stdin.setRawMode?.(false);
const { jwt, buckets, accountId } = JSON.parse(input.trim());
process.stderr.write('Uploading static assets.\n');
const { files } = JSON.parse(await readFile('.deploy/assets.json', 'utf8'));
let completion = jwt;
for (const bucket of buckets) {
  const form = new FormData();
  for (const hash of bucket) form.append(hash, new Blob([files[hash].content], { type: files[hash].type }), hash);
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/assets/upload?base64=true`, { method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(`Upload failed (${response.status}): ${JSON.stringify(result.errors)}`);
  if (result.result?.jwt) completion = result.result.jwt;
}
process.stdout.write(JSON.stringify({ completion }));
process.exit(0);
