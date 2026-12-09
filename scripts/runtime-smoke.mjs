import assert from 'node:assert/strict';
import { Miniflare, Response } from 'miniflare';
import { readFileSync } from 'node:fs';

const compatibilityDate = readFileSync('wrangler.toml', 'utf8').match(/^compatibility_date = "([^"]+)"/m)[1];
const official = { servers: [{ name: 'Official', address: 'https://official.example', kind: 0 }] };
const custom = { name: 'Private', address: 'https://private.example', kind: 2 };
let requests = 0;
const mf = new Miniflare({
  modules: true,
  scriptPath: 'src/index.js',
  compatibilityDate,
  bindings: { PATH_SECRET: 'ABC', CUSTOM_SERVERS: { servers: [custom] } },
  kvNamespaces: ['ANISETTE_KV'],
  outboundService: async request => {
    assert.equal(request.url, 'https://servers.sidestore.io/servers.json');
    requests++;
    return new Response(JSON.stringify(official), { headers: { 'Content-Type': 'application/json' } });
  },
});
try {
  assert.equal((await mf.dispatchFetch('https://worker.example/wrong/servers.json')).status, 404);
  const first = await mf.dispatchFetch('https://worker.example/ABC/servers.json');
  const body = await first.text();
  assert.equal(first.status, 200, body);
  assert.deepEqual(JSON.parse(body), { servers: [...official.servers, custom] });
  const kv = await mf.getKVNamespace('ANISETTE_KV');
  const stored = await kv.get('upstream', 'json');
  assert.deepEqual(stored.list, official);
  assert.equal((await mf.dispatchFetch('https://worker.example/ABC/servers.json')).status, 200);
  assert.equal(requests, 1);
  console.log('workerd runtime smoke test passed: authorization, fetch, JSON binding, KV write/read, merge');
} finally {
  await mf.dispose();
}
