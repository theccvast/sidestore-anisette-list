import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const official = { servers: [
  { name: 'Official', address: 'https://official.example', kind: 0 },
  { name: 'Mac', address: 'https://mac.example', kind: 2 }
], cache: 'https://old.example/cache' };
const privateEntry = { name: 'Private', address: 'https://private.example', kind: 1 };
const snapshot = list => JSON.stringify({ updatedAt: '2026-12-09T00:00:00Z', list });

function fixture(t, { cached = null, secret = 'ABC', custom, upstream = official, failure = false, writeFailure = false, readFailure = false } = {}) {
  let state = cached === null ? null : snapshot(cached);
  const calls = { fetch: 0, get: 0, put: 0 };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.redirect, 'follow');
    calls.fetch++;
    assert.equal(url, 'https://servers.sidestore.io/servers.json');
    return failure ? new Response('offline', { status: 503 }) : Response.json(upstream);
  });
  const env = {
    PATH_SECRET: secret, CUSTOM_SERVERS: custom,
    ANISETTE_KV: {
      async get(key, type) {
        calls.get++;
        assert.equal(key, 'upstream');
        assert.equal(type, 'json');
        if (readFailure) throw Error('read failed');
        return state === null ? null : JSON.parse(state);
      },
      async put(key, value) {
        calls.put++;
        assert.equal(key, 'upstream');
        if (writeFailure) throw Error('write failed');
        state = value;
      },
    },
  };
  const request = (path = '/ABC/servers.json', method = 'GET') =>
    worker.fetch(new Request('https://worker.example' + path, { method }), env);
  return { env, calls, request, state: () => state };
}

test('first deployment without password and wrong paths fail closed without KV or network', async t => {
  const f = fixture(t, { secret: '' });
  assert.equal((await f.request()).status, 404);
  delete f.env.PATH_SECRET;
  assert.equal((await f.request()).status, 404);
  f.env.PATH_SECRET = 'ABC';
  for (const path of ['/', '/abc/servers.json', '/ABC', '/ABC/servers.json/', '/%ZZ/servers.json']) {
    assert.equal((await f.request(path)).status, 404);
  }
  assert.equal((await f.request('/ABC/servers.json', 'POST')).status, 404);
  assert.deepEqual(f.calls, { fetch: 0, get: 0, put: 0 });
});

test('short, long and encoded passwords work; no length policy', async t => {
  const f = fixture(t, { cached: official });
  for (const password of ['A', 'ABC', 'a'.repeat(129), '中文 +#?%']) {
    f.env.PATH_SECRET = password;
    assert.equal((await f.request('/' + encodeURIComponent(password) + '/servers.json')).status, 200);
  }
});

test('cold initialization fetches and saves only public upstream data; later request reads KV', async t => {
  const f = fixture(t, { custom: JSON.stringify({ servers: [privateEntry] }) });
  const r = await f.request();
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.equal(r.headers.get('content-type'), 'application/json; charset=utf-8');
  const body = await r.text();
  assert.match(body, /^\\{\\n  \\"servers\\": \\[\\n/);
  assert.deepEqual(JSON.parse(body), { servers: [...official.servers, privateEntry] });
  assert.ok(!f.state().includes(privateEntry.address));
  assert.ok(!f.state().includes('"cache"'));
  assert.equal((await f.request()).status, 200);
  assert.deepEqual(f.calls, { fetch: 1, get: 2, put: 1 });
});

test('custom change is immediate, exact-address override preserves position, no KV write', async t => {
  const f = fixture(t, { cached: official });
  assert.deepEqual(await (await f.request()).json(), { servers: official.servers });
  const replacement = { ...official.servers[0], name: 'Override' };
  f.env.CUSTOM_SERVERS = JSON.stringify({ servers: [replacement, privateEntry, privateEntry] });
  assert.deepEqual(await (await f.request()).json(), { servers: [replacement, official.servers[1], privateEntry] });
  f.env.CUSTOM_SERVERS = { servers: [] };
  assert.deepEqual(await (await f.request()).json(), { servers: official.servers });
  assert.equal(f.calls.fetch, 0);
  assert.equal(f.calls.put, 0);
});

test('invalid custom JSON or entries return generic 503 without reading upstream', async t => {
  const f = fixture(t, { cached: official });
  for (const value of ['bad private JSON', '{"servers":null}', '{"servers":[{"name":"x","address":"ftp://example.com","kind":0}]}']) {
    f.env.CUSTOM_SERVERS = value;
    const r = await f.request();
    assert.equal(r.status, 503);
    assert.equal(await r.text(), 'Invalid CUSTOM_SERVERS configuration');
  }
  assert.deepEqual(f.calls, { fetch: 0, get: 0, put: 0 });
});

test('cron refresh stores validated official list without reading custom or secret', async t => {
  const f = fixture(t, { secret: '', custom: 'invalid' });
  await worker.scheduled({}, f.env);
  assert.deepEqual(JSON.parse(f.state()).list, { servers: official.servers });
  assert.equal(f.calls.put, 1);
});

test('upstream network failure preserves existing snapshot', async t => {
  const f = fixture(t, { cached: official, failure: true });
  const before = f.state();
  await assert.rejects(worker.scheduled({}, f.env), /synchronization failed/);
  assert.equal(f.state(), before);
  assert.equal(f.calls.put, 0);
  assert.equal((await f.request()).status, 200);
});

test('invalid or empty official response never overwrites last good snapshot', async t => {
  const f = fixture(t, { cached: official, upstream: { servers: [] } });
  const before = f.state();
  await assert.rejects(worker.scheduled({}, f.env));
  assert.equal(f.state(), before);
  assert.equal(f.calls.put, 0);
});

test('first fetch failure returns 503 without storing invalid data', async t => {
  const f = fixture(t, { failure: true });
  assert.equal((await f.request()).status, 503);
  assert.equal(f.calls.put, 0);
});

test('successful cold fetch can serve even if KV write fails', async t => {
  const f = fixture(t, { writeFailure: true });
  assert.equal((await f.request()).status, 200);
  assert.equal(f.state(), null);
});

test('missing binding or KV read failure returns generic 503', async t => {
  const f = fixture(t, { readFailure: true });
  const failed = await f.request();
  assert.equal(failed.status, 503);
  assert.equal(await failed.text(), 'Server list unavailable: KV_READ_FAILED');
  delete f.env.ANISETTE_KV;
  const missing = await f.request();
  assert.equal(missing.status, 503);
  assert.equal(await missing.text(), 'Server list unavailable: KV_BINDING_MISSING');
});

test('authorized upstream errors report safe diagnostic codes', async t => {
  const f = fixture(t, { failure: true });
  const failed = await f.request();
  assert.equal(failed.status, 503);
  assert.equal(await failed.text(), 'Server list unavailable: UPSTREAM_HTTP_503');
  globalThis.fetch.mock.mockImplementation(async () => { throw new Error('private details'); });
  assert.equal(await (await f.request()).text(), 'Server list unavailable: UPSTREAM_FETCH_FAILED');
  globalThis.fetch.mock.mockImplementation(async () => Response.json({ servers: [] }));
  assert.equal(await (await f.request()).text(), 'Server list unavailable: UPSTREAM_INVALID_RESPONSE');
});
