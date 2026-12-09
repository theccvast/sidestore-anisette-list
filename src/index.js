const UPSTREAM = 'https://servers.sidestore.io/servers.json';
const SNAPSHOT_KEY = 'upstream';
const MAX_UPSTREAM_BYTES = 2 * 1024 * 1024;

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function response(body, status = 200, json = false) {
  return new Response(body, {
    status,
    headers: { ...headers, 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8' },
  });
}

function authorized(request, secret) {
  if (request.method !== 'GET' || typeof secret !== 'string' || secret.length === 0) return false;
  const match = /^\/([^/]+)\/servers\.json$/.exec(new URL(request.url).pathname);
  if (!match) return false;
  try {
    return decodeURIComponent(match[1]) === secret;
  } catch {
    return false;
  }
}

function validateList(data, allowEmpty = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !Array.isArray(data.servers) || (!allowEmpty && !data.servers.length)) {
    throw new Error('Invalid server list');
  }
  for (const server of data.servers) {
    if (!server || typeof server !== 'object' || Array.isArray(server) ||
        typeof server.name !== 'string' || !server.name.trim() ||
        typeof server.address !== 'string' || !Number.isInteger(server.kind)) {
      throw new Error('Invalid server entry');
    }
    const url = new URL(server.address);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) throw new Error('Invalid server address');
  }
  const { cache, ...clean } = data;
  return clean;
}

function customList(value) {
  if (value === undefined || value === null || value === '') return [];
  return validateList(typeof value === 'string' ? JSON.parse(value) : value, true).servers;
}

function merge(upstream, custom) {
  const entries = new Map();
  for (const server of [...upstream.servers, ...custom]) entries.set(server.address, server);
  return { ...upstream, servers: [...entries.values()] };
}

async function readBoundedBody(result) {
  const reader = result.body?.getReader();
  if (!reader) throw new Error('Missing upstream response');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0, body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_UPSTREAM_BYTES) throw new Error('Upstream response too large');
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function download() {
  const result = await fetch(UPSTREAM, {
    headers: { Accept: 'application/json', 'User-Agent': 'sidestore-anisette-list/1.0' },
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
    cache: 'no-store',
  });
  if (!result.ok) throw new Error('Upstream unavailable');
  return validateList(JSON.parse(await readBoundedBody(result)));
}

async function saveSnapshot(kv, list) {
  await kv.put(SNAPSHOT_KEY, JSON.stringify({ updatedAt: new Date().toISOString(), list }));
}

async function loadSnapshot(kv) {
  const value = await kv.get(SNAPSHOT_KEY, 'json');
  if (value === null) return null;
  return validateList(value.list);
}

async function getUpstream(kv) {
  if (!kv) throw new Error('Missing KV binding');
  const cached = await loadSnapshot(kv);
  if (cached) return cached;
  const list = await download();
  // A concurrent cold request or KV write limit must not discard valid fetched data.
  try { await saveSnapshot(kv, list); } catch { /* retry on next cache miss or cron */ }
  return list;
}

export default {
  async fetch(request, env) {
    if (!authorized(request, env.PATH_SECRET)) return response('Not Found', 404);
    let custom;
    try { custom = customList(env.CUSTOM_SERVERS); }
    catch { return response('Invalid CUSTOM_SERVERS configuration', 503); }
    try {
      const upstream = await getUpstream(env.ANISETTE_KV);
      return response(JSON.stringify(merge(upstream, custom)), 200, true);
    } catch {
      return response('Server list unavailable', 503);
    }
  },
  async scheduled(_controller, env) {
    // No secrets or private URLs are read or logged during synchronization.
    try {
      const list = await download();
      await saveSnapshot(env.ANISETTE_KV, list);
    } catch {
      // No deletion/expiration: a failed update leaves the last good snapshot intact.
      throw new Error('Official server list synchronization failed');
    }
  },
};
