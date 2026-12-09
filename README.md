# SideStore Anisette List

English | [简体中文](README.zh-CN.md)

A self-hosted Anisette server list for SideStore, powered by Cloudflare Workers. It synchronizes the official list, merges your own private servers and exposes the result behind a password-protected URL. This is an independent project, **not an Anisette authentication server**.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/theccvast/sidestore-anisette-list)

## Quick start

1. Click the deployment button, sign in to Cloudflare and authorize GitHub. Cloudflare creates a repository copy in your account, provisions a KV namespace, and deploys the Worker. The new repository is your own copy; future code updates do not automatically follow this source repository.
2. In the deployed Worker's **Settings → Variables and Secrets**, add the runtime secrets below and deploy the configuration changes. Do not use build-time environment variables. No GitHub token or Cloudflare API token is needed at runtime.
3. Open `https://YOUR-WORKER-DOMAIN/PATH_SECRET/servers.json` with your real domain and password, then configure that complete URL as the Anisette **server-list URL** in SideStore and refresh the list.

The first deployment does not require a password. Until one is configured, every HTTP request returns 404. No private data is exposed.

### Runtime configuration

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `PATH_SECRET` | Secret | For access | Your own nonempty, case-sensitive password. No imposed length restriction. |
| `CUSTOM_SERVERS` | Secret | No | JSON object containing a `servers` array. Omit it or use an empty array to serve only official servers. |

Example `CUSTOM_SERVERS` value (replace the example addresses; paste JSON without enclosing quotes):

```json
{
  "servers": [
    { "name": "My Anisette", "address": "https://anisette.example.com", "kind": 0 },
    { "name": "My Mac ADI", "address": "https://mac.example.com", "kind": 2 }
  ]
}
```

The `address` is the base URL of a working Anisette server, not a server-list URL. `kind`: 0 = Android ADI, 1 = Windows ADI, 2 = macOS ADI. This label cannot change the actual authentication backend.

Cloudflare limits each variable to 5 KB. A compact JSON value saves space. For example, a password of `ABC` maps to `/ABC/servers.json`. A short password works but is easily guessed; choose a long random value for real use. URL-encode special characters as one path segment; avoid slash, backslash, and dot-only passwords that proxies or browsers may normalize. Do not add a trailing slash.

### Manual Git-based deployment

Use **Workers**, not Pages. Import your own repository or copy of this template.

| Setting | Value |
| --- | --- |
| Worker name | `sidestore-anisette-list` (or edit `name` in your own `wrangler.toml` to match your Worker) |
| Production branch | `main` |
| Root directory | Default, repository root |
| Build command | Leave blank |
| Deploy command | `npx wrangler deploy` |

Wrangler 4.172.1 is pinned in package.json. It supports automatic KV provisioning; do not put an account-specific KV ID in the source template. The deployment identity must have KV creation permissions. If provisioning is unavailable, create a KV namespace manually and configure its ID in **your own deployment copy** under the `ANISETTE_KV` binding.

The Deploy button may write resource IDs/name into the new copy; direct Git-based deployment can keep auto-provisioned IDs in Cloudflare. Do not publish your runtime secrets.

For an existing Worker (including a migration from an older list service), match the existing Worker name in the deployment copy, retain the domain, check the runtime secrets, and add the new KV binding via deployment. Disable the old data synchronization workflow only after verifying the new deployment. A new one-click Worker does not automatically inherit the old domain.

## Synchronization and storage

- Source: [official SideStore server list](https://servers.sidestore.io/servers.json).
- Cron: `0 */6 * * *` (00:00, 06:00, 12:00, 18:00 UTC). Cloudflare may take time to propagate new triggers.
- One KV key, `upstream`, stores the last validated official list and its update timestamp. No expiry; no private list or password is stored in KV.
- If KV is empty, the first authorized request attempts to initialize it immediately. A successful fetch can still be returned if the KV write fails.
- A failed scheduled update never deletes or overwrites a valid snapshot. An empty or malformed upstream list is rejected.
- Each authorized request merges the current runtime custom list with the stored official list. Exact address matches are deduplicated, custom entries win, and the original upstream order is retained. New custom addresses are appended. The upstream `cache` field is removed.
- Updating custom servers only requires changing the runtime variable and deploying the configuration; no Git commit or cron wait.
- If the initial upstream fetch fails, or KV cannot be read, the authorized request returns 503. Invalid custom configuration also returns 503 rather than silently discarding it.

## Cost and privacy

Designed for Cloudflare's free plan. Four scheduled KV writes per day, normally one KV read per authorized request, plus initialization/retries. See [KV pricing](https://developers.cloudflare.com/kv/platform/pricing/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Free quotas apply across the account; availability is not guaranteed if limits are exceeded. KV is eventually consistent, so updates may take time to propagate.

The list password is a bearer secret, not account authentication. Anyone with the full URL can read the list. The listed Anisette services themselves are not protected by this Worker. Use HTTPS. Responses are not cacheable. Invocation observability is disabled by default because request URLs contain the password. Avoid logging or sharing full URLs, including live tails, browser history, and third-party proxy logs. Private values should exist only in your own Cloudflare runtime configuration.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Missing package.json / static files error | Use the repository root and Workers deployment, not Pages; leave build command blank. |
| Worker name mismatch | Match `wrangler.toml` name to the selected Worker. The button configures the new copy for you. |
| Hello World | Check the domain and active deployed version. |
| 404 | Set and activate `PATH_SECRET`; use the exact case-sensitive URL with `/servers.json`. Unconfigured or wrong paths always return 404. |
| 503: Invalid CUSTOM_SERVERS configuration | Correct the JSON and entry fields, then deploy the runtime change. |
| 503: Server list unavailable | Check the KV binding, quotas, and upstream availability. |
| Variables disappear after code deployment | Confirm the correct Worker and active version, runtime Secret type, and `keep_vars = true`. Do not define private defaults in Wrangler. |
| KV not created | Use supported Wrangler and permissions; check Bindings. |
| List not updating | Inspect the Cron trigger and KV `upstream` value's timestamp. Check the scheduled execution status and upstream availability. |
| SideStore login fails | Test the actual Anisette server separately. A correct JSON list does not guarantee Apple authentication success. |

## Development

Node.js 22+. Run `npm install`, `npm test`, and `npx wrangler deploy --dry-run`. For local testing use `npm run dev`; put test secrets in an ignored `.dev.vars` file and never commit real values. Tests use mock upstream/KV and do not deploy a Worker. A dry run does not prove live Cloudflare deployment.

References: [Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/).

[MIT License](LICENSE). Not affiliated with SideStore or Apple.
