# SideStore Anisette List

English | [简体中文](README.zh-CN.md)

A self-hosted Anisette server list for SideStore, powered by Cloudflare Workers. It synchronizes the official list, merges your own private servers and exposes the result behind a password-protected URL. This is an independent project, **not an Anisette authentication server**.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/theccvast/sidestore-anisette-list)

## Choose a deployment method

All four methods run the **same Worker**. Choose only one; after deployment, follow [runtime configuration](#runtime-configuration) and [verify and use](#verify-and-use).

| Method | Your own remote Git repository | KV and Cron setup | Code upgrades |
| --- | --- | --- | --- |
| [A. One-click deployment](#a-one-click-deployment) | Created automatically | Automatic | Update your copy |
| [B. Fork / existing repository](#b-fork--existing-repository) | Required; reuse your existing repo or fork | Automatic | Sync/push changes |
| [C. Wrangler CLI](#c-wrangler-cli) | Not required | Automatic | Deploy updated local code |
| [D. Paste source in dashboard](#d-paste-source-in-dashboard) | Not required | Manual, once | Replace source in dashboard |

A Cloudflare account with permission to create Workers and KV namespaces is required. No paid plan, GitHub token or runtime Cloudflare API token is required for normal use. The first deployment does not require a password; until a nonempty password is activated, all HTTP requests return 404.

### A. One-click deployment

1. Click the Deploy to Cloudflare button above, sign in and authorize GitHub (or GitLab if offered).
2. Choose the account, repository name and Worker name. Cloudflare **creates a separate Git repository in your account**, connects it to Workers Builds and configures resources. This is not a direct installation from the original repository.
3. Complete deployment. Check the Worker has a KV binding named `ANISETTE_KV` and a six-hour Cron Trigger.
4. Continue to [runtime configuration](#runtime-configuration).

Future upstream code updates do not automatically propagate to the repository copy. The list itself updates automatically without any Git commits. If you do not want an extra Git repository, choose C or D instead.

### B. Fork / existing repository

1. Fork this repository into your own GitHub account, or reuse a repository you already own (the original repository owner does not need to fork).
2. In Cloudflare Workers & Pages, create an application by importing a Git repository. Authorize Cloudflare's Git integration for that repository. Select **Workers**, not Pages.
3. Use these settings:

| Setting | Value |
| --- | --- |
| Worker name | `sidestore-anisette-list` |
| Production branch | `main` |
| Root directory | Default / repository root |
| Build command | Leave blank |
| Deploy command | `npx wrangler deploy` |

If you want a different Worker name, change `name` in your own repository's root `wrangler.toml` to the exact Worker name **before** deploying. The Git repository name and custom domain do not have to match it.

4. Deploy, verify the KV binding and Cron Trigger, then continue to [runtime configuration](#runtime-configuration).

For future code upgrades, review/sync upstream changes into your fork or existing deployment repository and push to its production branch. Keep your Worker name and any account-specific binding IDs. A successful push can trigger Workers Builds; routine list synchronization does not trigger Git builds.

### C. Wrangler CLI

No remote repository, Fork, or Workers Builds connection is needed. Install Git and Node.js 22 or later (including npm), then run locally:

```sh
git clone https://github.com/theccvast/sidestore-anisette-list.git
cd sidestore-anisette-list
npm install
npx wrangler login
npx wrangler deploy
```

The login opens Cloudflare authorization in your browser. Select the intended Cloudflare account if prompted. If deploying to an existing Worker or choosing a different name, edit the root `wrangler.toml` first to match the intended Worker exactly; do not accidentally overwrite an unrelated Worker.

Wrangler creates/binds KV and configures Cron from the file. It may write the generated KV ID back to the local configuration. Keep that ID and the chosen Worker name for subsequent deployments. Continue to [runtime configuration](#runtime-configuration) in the dashboard.

For code upgrades, review upstream changes and update the local source (for example with Git after safeguarding local configuration edits), then run `npm install` and `npx wrangler deploy` again. Resolve any configuration conflicts rather than discarding your existing name or KV ID. Do not create a new namespace for each upgrade.

### D. Paste source in dashboard

No Git account, remote repository, terminal or local Node.js installation is required. This method requires a one-time manual KV binding and Cron setup because copying JavaScript does **not** apply `wrangler.toml`.

1. In Cloudflare Workers & Pages, create a Worker with the **Hello World** template, choose your Worker name and deploy.
2. Open [src/index.js (raw source)](https://raw.githubusercontent.com/theccvast/sidestore-anisette-list/main/src/index.js), copy the **entire JavaScript file** (not the GitHub HTML page), open the Worker's **Edit code** editor and replace the complete example script. Keep it in ES module format (`export default`). Select **Deploy**, not just Save.
3. Under the Worker's compatibility settings, use a compatibility date of `2026-12-09` or later. Turn off persisted request/invocation logging under Observability, since URLs contain a password. Keep the workers.dev domain enabled or configure your own HTTPS domain.
4. In the Cloudflare account's **Storage & databases → KV (Workers KV)**, create a namespace, for example `sidestore-anisette-list`. In the Worker, open **Bindings → Add binding → KV namespace** (in some dashboard layouts, Settings → Bindings). Set the variable/binding name to exactly `ANISETTE_KV`, select the namespace you just created, and save/deploy the change. The namespace display name is arbitrary; the binding name is not. Do not create any keys manually.
5. In the Worker, open **Settings → Triggers → Cron Triggers** (or Trigger Events), add the custom schedule `0 */6 * * *`, and save. It runs at 00:00, 06:00, 12:00 and 18:00 UTC. New triggers can take time to propagate.
6. Continue to [runtime configuration](#runtime-configuration). Verify that the new version, binding and runtime variables are active.

For upgrades, copy the latest complete source into the same Worker's editor and deploy. Retain the existing KV namespace, binding, Cron, domain and runtime variables; check the configuration after deployment. Review release changes for any new configuration requirements. Do not connect Workers Builds to this manually managed Worker unless you intend to switch deployment methods.

### Automatic KV provisioning (A–C)

Wrangler 4.172.1 is pinned in package.json. With sufficient resource-creation permission, automatic provisioning uses the `ANISETTE_KV` binding without a prefilled ID. Do not add your account-specific KV ID to the original template. If automatic provisioning fails, create a KV namespace and add its ID under the binding in **your own** configuration:

```toml
[[kv_namespaces]]
binding = "ANISETTE_KV"
id = "YOUR_KV_NAMESPACE_ID"
```

Reuse an existing binding/namespace on future deployments. The dashboard can retain auto-provisioned IDs for Git deployments; CLI can write IDs back locally. If migrating an existing Worker, match its name and preserve its domain, existing runtime variables and intended KV namespace. Disable any old synchronization workflow only after the new deployment is verified. A newly created Worker will not inherit an old domain.

Official instructions: [Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [KV setup](https://developers.cloudflare.com/kv/get-started/), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/).

## Runtime configuration

In the deployed Worker's **Settings → Variables and Secrets**, configure the following runtime variables, then deploy the changes. Do not put real values into Git, source code, or build-time variables.

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `PATH_SECRET` | Secret | For access | Your own nonempty, case-sensitive password. No imposed length restriction. |
| `CUSTOM_SERVERS` | **JSON** | No | Editable JSON object containing a `servers` array. Omit it or use an empty array to serve only official servers. |

Use JSON (not Secret) for `CUSTOM_SERVERS` so you can view and edit the existing list in the dashboard. This keeps the configuration out of Git but is not encrypted; authorized Cloudflare account users can read it. Do not include credentials or tokens in server addresses. If you intentionally need a write-only value, Secret containing JSON is also supported by the Worker. Text containing JSON is supported as well.

If you previously created `CUSTOM_SERVERS` as a Secret, Cloudflare cannot reveal its saved value in the dashboard. Recover the original JSON from your own records, then replace the binding with a JSON variable of the same name (delete and recreate if the type cannot be edited). Deploy the change. The Worker code does not need to change.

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

## Verify and use

1. Confirm `ANISETTE_KV` is bound and the Cron Trigger is present. A newly created namespace should be empty.
2. Visit the Worker root or an incorrect password path; the response must be 404.
3. Set a nonempty `PATH_SECRET`, deploy it, and open `https://YOUR-WORKER-DOMAIN/PATH_SECRET/servers.json` using the actual domain and password. The first authorized request fetches the official list if necessary. Expect HTTP 200 and a JSON object containing a nonempty `servers` array.
4. If using `CUSTOM_SERVERS`, check that your entries appear and exact-address duplicates are replaced. Do not share the resulting JSON or complete URL publicly.
5. Enter the complete URL in SideStore's Anisette **server-list URL** configuration and refresh the list. This is not the URL of an individual Anisette authentication server.

After a code upgrade, recheck the URL, original runtime variables and KV binding. After the next Cron execution, verify the `upstream` key's timestamp and scheduled execution status. A dry-run alone does not establish that the live deployment works.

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

The list password is a bearer secret, not account authentication. Anyone with the full URL can read the list. The listed Anisette services themselves are not protected by this Worker. Use HTTPS. Responses are not cacheable. Invocation observability is disabled by the Wrangler configuration; dashboard-only deployments must turn it off manually because request URLs contain the password. Avoid logging or sharing full URLs, including live tails, browser history, and third-party proxy logs. Private values should exist only in your own Cloudflare runtime configuration.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Missing package.json / static files error | Use the repository root and Workers deployment, not Pages; leave build command blank. |
| Worker name mismatch | Match `wrangler.toml` name to the selected Worker. The button configures the new copy for you. |
| Hello World | Check the domain and active deployed version. |
| 404 | Set and activate `PATH_SECRET`; use the exact case-sensitive URL with `/servers.json`. Unconfigured or wrong paths always return 404. |
| 503: Invalid CUSTOM_SERVERS configuration | Correct the JSON and entry fields, then deploy the runtime change. |
| 503: Server list unavailable: KV_BINDING_MISSING | Check that the active Worker has a KV binding named ANISETTE_KV. |
| 503: Server list unavailable: KV_READ_FAILED / KV_INVALID_SNAPSHOT | Check the bound namespace, quotas and stored upstream value. |
| 503: Server list unavailable: UPSTREAM_FETCH_FAILED / UPSTREAM_HTTP_... / UPSTREAM_INVALID_RESPONSE | Check official upstream connectivity, HTTP status and response validity. |
| Variables disappear after code deployment | Confirm the correct Worker and active version, runtime variable names/types, and `keep_vars = true`. Do not define private defaults in Wrangler. |
| KV not created / missing binding | For A–C, check Wrangler and permissions; for D, manually create and bind a namespace as ANISETTE_KV. |
| List not updating | For dashboard-only deployments, ensure the Cron was added manually. Inspect the Cron trigger and KV `upstream` value's timestamp. Check the scheduled execution status and upstream availability. |
| SideStore login fails | Test the actual Anisette server separately. A correct JSON list does not guarantee Apple authentication success. |

## Development

Node.js 22+. Run `npm install`, `npm test`, and `npx wrangler deploy --dry-run`. For local testing use `npm run dev`; put local test variables in an ignored `.dev.vars` file and never commit real values. Unit tests mock upstream/KV. Run `node scripts/runtime-smoke.mjs` after npm install for a local workerd test with a simulated upstream and actual local KV. Neither test deploys to Cloudflare. A dry run does not prove live Cloudflare deployment.

References: [Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/).

[MIT License](LICENSE). Not affiliated with SideStore or Apple.
