# SideStore Anisette List

[English](README.md) | 简体中文

基于 Cloudflare Workers 的自托管 SideStore Anisette 服务器列表。自动同步官方列表、合并私人服务器，并通过固定密码路径提供访问。本项目是独立项目，**不是 Anisette 认证服务端**。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/theccvast/sidestore-anisette-list)

## 选择部署方式

四种方式运行的是**同一份 Worker 程序**，任选一种即可。部署完成后统一进行[运行时配置](#运行时配置)和[验证与使用](#验证与使用)。

| 方式 | 是否需要自己的远程 Git 仓库 | KV / Cron | 程序升级 |
| --- | --- | --- | --- |
| [A. 一键部署](#a-一键部署) | 自动创建副本 | 自动配置 | 更新自己的副本 |
| [B. Fork / 已有仓库](#b-fork--已有仓库) | 需要，已有仓库可直接复用 | 自动配置 | 同步并提交代码 |
| [C. Wrangler 命令行](#c-wrangler-命令行) | 不需要 | 自动配置 | 更新本地代码后部署 |
| [D. 控制台粘贴源码](#d-控制台粘贴源码) | 不需要 | 首次手动配置 | 替换控制台源码 |

所有方式都需要具备创建 Worker 和 KV 权限的 Cloudflare 账户。正常使用不需要付费计划、GitHub Token 或运行时 Cloudflare API Token。首次部署不要求提前设置密码；未启用非空密码时，所有 HTTP 请求均返回 404。

### A. 一键部署

1. 点击上方 Deploy to Cloudflare 按钮，登录 Cloudflare 并授权 GitHub（如提供 GitLab 选项也可选择）。
2. 选择账户、仓库名称和 Worker 名称。Cloudflare 会**在你的账户中额外创建一份 Git 仓库副本**，连接 Workers Builds 并配置资源。这不是直接从原始公开仓库安装。
3. 完成部署后，确认 Worker 存在名为 `ANISETTE_KV` 的 KV 绑定及每六小时执行的 Cron。
4. 继续[运行时配置](#运行时配置)。

原项目以后更新代码，不会自动同步到你的仓库副本；官方服务器列表仍会独立自动更新，不需要 Git 提交。如果不希望创建额外 Git 仓库，请选择 C 或 D。

### B. Fork / 已有仓库

1. 将本仓库 Fork 到自己的 GitHub 账户，或者使用已有的项目仓库（原仓库所有者不需要 Fork）。
2. 进入 Cloudflare Workers & Pages，通过导入 Git 仓库创建应用，授权 Cloudflare 访问相应仓库。选择 **Workers**，不要选择 Pages。
3. 使用下列部署参数：

| 配置项 | 值 |
| --- | --- |
| Worker 名称 | `sidestore-anisette-list` |
| 生产分支 | `main` |
| 构建目录 | 默认（仓库根目录） |
| Build Command | 留空 |
| Deploy Command | `npx wrangler deploy` |

如果想使用不同的 Worker 名称，必须在部署前将自己仓库根目录 `wrangler.toml` 中的 `name` 修改为实际 Worker 名称。GitHub 仓库名及自定义域名不需要与其一致。

4. 部署成功后检查 KV 绑定和 Cron，继续[运行时配置](#运行时配置)。

后续程序升级时，审阅并同步上游代码到自己的仓库，再提交至生产分支。保留原 Worker 名称及账户专属的 KV ID。Git 提交可触发 Workers Builds；日常服务器列表同步不触发构建。

### C. Wrangler 命令行

不需要远程 Git 仓库、Fork 或连接 Workers Builds。电脑需安装 Git、Node.js 22 或以上版本（包含 npm），然后执行：

```sh
git clone https://github.com/theccvast/sidestore-anisette-list.git
cd sidestore-anisette-list
npm install
npx wrangler login
npx wrangler deploy
```

登录命令会打开浏览器进行 Cloudflare 授权；如有多个账户，选择正确账户。若使用已有 Worker 或自定义名称，先修改根目录 `wrangler.toml` 的 `name`，确保指向目标 Worker，不要误覆盖其他服务。

Wrangler 根据配置文件自动创建并绑定 KV、设置 Cron，可能将新 KV ID 写回本地配置文件。保留此 ID 和 Worker 名称供后续部署复用。然后在 Cloudflare 控制台完成[运行时配置](#运行时配置)。

程序升级时，先保护本地配置改动，再审阅和更新上游源码（可使用 Git），重新执行 `npm install` 与 `npx wrangler deploy`。遇到配置冲突时保留自己的名称和已有 KV ID，不要每次升级都新建 KV。

### D. 控制台粘贴源码

不需要 GitHub 账户、远程仓库、命令行或本地 Node.js。由于直接复制 JavaScript **不会应用 wrangler.toml**，首次需要手动创建并绑定 KV、设置 Cron。

1. 进入 Cloudflare Workers & Pages，选择 **Hello World** 模板创建 Worker，自行设置名称并部署。
2. 打开 [src/index.js 原始源码](https://raw.githubusercontent.com/theccvast/sidestore-anisette-list/main/src/index.js)，复制**完整 JavaScript 源码**（不是 GitHub 网页 HTML）。打开 Worker 的 **Edit code（编辑代码）**，完整替换示例代码，保留 ES Module 格式（`export default`），点击 **Deploy（部署）**，而不是仅保存。
3. 在 Worker 的兼容性设置中，将 Compatibility Date 设为 `2026-12-09` 或之后的日期。在 Observability（可观测性）中关闭持久化请求/调用日志，因为访问 URL 含密码。保留 workers.dev 域名或配置自己的 HTTPS 域名。
4. 在 Cloudflare 账户的 **Storage & databases → KV（Workers KV）** 中新建命名空间，例如 `sidestore-anisette-list`。回到 Worker，进入 **Bindings → Add binding → KV namespace**（部分界面位于 Settings → Bindings），将变量/绑定名称填写为 **`ANISETTE_KV`**，选择刚创建的命名空间，保存并部署生效。命名空间显示名称可自定义，绑定名称必须完全一致。无需手动创建 Key。
5. 在 Worker 的 **Settings → Triggers → Cron Triggers**（部分界面称 Trigger Events）中添加自定义 Cron 表达式 `0 */6 * * *` 并保存。执行时间为 UTC 00:00、06:00、12:00、18:00（UTC+8：08:00、14:00、20:00、02:00）。新增定时任务可能需要一定传播时间。
6. 继续[运行时配置](#运行时配置)，并检查代码版本、KV 绑定和变量是否已生效。

后续升级只需将最新版完整源码替换到原 Worker 的编辑器并部署，继续使用原有 KV、绑定、Cron、域名和运行时变量。部署后复查配置，并留意新版是否新增配置要求。除非计划切换部署方式，否则不要为此 Worker 再连接 Workers Builds。

### 自动创建 KV（方式 A–C）

package.json 固定 Wrangler 4.172.1。部署身份具有资源创建权限时，可直接通过 `ANISETTE_KV` 绑定自动创建 KV，无需预先填写 ID。不要把自己的 KV ID 写入原始公开模板。如果自动创建失败，可手动创建 KV，并在**自己的部署配置**中填写 ID：

```toml
[[kv_namespaces]]
binding = "ANISETTE_KV"
id = "YOUR_KV_NAMESPACE_ID"
```

后续部署复用同一个绑定和命名空间。Git 集成部署的自动资源 ID 可保存在 Cloudflare，CLI 则可能写回本地文件。迁移已有 Worker 时，匹配原名称，保留域名、已有运行时变量及目标 KV 命名空间，验证新部署成功后再关闭旧同步工作流。新建 Worker 不会自动继承旧域名。

官方参考：[一键部署](https://developers.cloudflare.com/workers/platform/deploy-buttons/)、[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)、[KV 配置](https://developers.cloudflare.com/kv/get-started/)、[Cron 定时触发](https://developers.cloudflare.com/workers/configuration/cron-triggers/)、[Wrangler 配置](https://developers.cloudflare.com/workers/wrangler/configuration/)。

## 运行时配置

进入已部署 Worker 的 **Settings（设置）→ Variables and Secrets（变量和密钥）**，添加以下运行时变量，然后部署生效。不要将真实值写入 Git、源码或构建环境变量。

| 名称 | 类型 | 是否必需 | 说明 |
| --- | --- | --- | --- |
| `PATH_SECRET` | Secret（密钥） | 访问时必需 | 自行设置的非空密码，区分大小写，无人为长度限制 |
| `CUSTOM_SERVERS` | **JSON** | 否 | 可查看、编辑的 JSON 对象，包含 `servers` 数组；不设置或填空数组时仅返回官方列表 |

`CUSTOM_SERVERS` 请使用 JSON 类型，而非 Secret（密钥），便于以后直接查看和编辑已有列表。配置仅保存在自己的 Cloudflare 账户，不写入 Git，但 JSON 变量并非加密密钥，有账户权限的人员可以读取。请勿在服务器地址中包含密码或 Token。如果确实需要不可回读的配置，程序仍兼容包含 JSON 的 Secret，也兼容包含 JSON 的 Text 变量。

如果之前已将 `CUSTOM_SERVERS` 设置为 Secret，Cloudflare 控制台不能回读其原值。请从自己的原始记录找回 JSON，再将同名变量改为 JSON 类型（若不支持直接修改类型，则删除后重新添加），并部署生效。不需要修改 Worker 源码。

`CUSTOM_SERVERS` 示例（替换示例域名，直接粘贴 JSON，不额外添加引号）：

```json
{
  "servers": [
    { "name": "我的服务器", "address": "https://anisette.example.com", "kind": 0 },
    { "name": "Mac ADI 服务器", "address": "https://mac.example.com", "kind": 2 }
  ]
}
```

`address` 是实际 Anisette 认证服务器的基础地址，而不是服务器列表地址。类型 `kind`：0 为 Android ADI，1 为 Windows ADI，2 为 macOS ADI。修改标记不会改变服务端实际认证库。

Cloudflare 单个变量限制为 5 KB，压缩 JSON 可以节省空间。假设密码为 `ABC`，访问路径即为 `/ABC/servers.json`。短密码可以正常运行，但容易被猜中，实际使用建议设置较长的随机密码。特殊字符须按单个 URL 路径段编码；避免使用可能被代理或浏览器规范化的斜杠、反斜杠和纯点号密码。路径末尾不要添加斜杠。

## 验证与使用

1. 确认 `ANISETTE_KV` 已绑定、Cron 已配置；新建的 KV 无需提前填写数据。
2. 访问 Worker 根地址或错误密码路径，应返回 404。
3. 设置非空 `PATH_SECRET` 并部署生效后，使用实际域名和密码访问 `https://YOUR-WORKER-DOMAIN/PATH_SECRET/servers.json`。若 KV 为空，首次有效请求会尝试获取官方列表。正常应返回 HTTP 200 及包含非空 `servers` 数组的 JSON。
4. 如果配置了 `CUSTOM_SERVERS`，检查私人条目是否出现、同地址条目是否按规则覆盖。不要公开完整 URL 或响应内容。
5. 将完整 URL 填入 SideStore 的 Anisette **服务器列表 URL** 配置并刷新列表，而不是填入单个认证服务器的地址栏。

程序升级后复查原访问地址、运行时变量与 KV 绑定；下一次 Cron 执行后检查 KV 中 `upstream` 的更新时间及定时执行状态。仅通过 dry-run 不代表线上部署成功。

## 同步与存储

- 数据来源：[SideStore 官方服务器列表](https://servers.sidestore.io/servers.json)。
- 每六小时执行一次 Cron：`0 */6 * * *`，即 UTC 00:00、06:00、12:00、18:00（UTC+8 为 08:00、14:00、20:00、02:00）。新增定时触发器可能需要传播时间。
- KV 只保存一个 `upstream` Key，包含最近一次有效官方列表和更新时间，不设置过期时间，不存储密码或私人列表。
- KV 为空时，首次通过密码验证的请求立即尝试初始化；如果成功获取但 KV 写入失败，仍可返回有效数据。
- 定时同步失败不会删除或覆盖旧数据；空列表和异常官方数据不写入 KV。
- 每次有效访问将当前私人变量与官方列表合并。完全相同的 address 去重，私人条目覆盖官方同地址条目并保留原位置，新地址追加到末尾，移除官方 `cache` 字段。
- 修改私人变量并部署后立即生效，无需 Git 提交，也无需等待 Cron。
- 首次无法获取官方列表或 KV 读取失败时返回 503；私人 JSON 格式错误也返回 503，不静默忽略配置。

## 费用与隐私

面向 Cloudflare 免费计划：每日四次计划 KV 写入，正常每次有效访问一次 KV 读取，另有初始化和重试。参见 [KV 定价](https://developers.cloudflare.com/kv/platform/pricing/)及 [Workers 限制](https://developers.cloudflare.com/workers/platform/limits/)。免费额度为账户共享，超出额度可能导致操作失败。KV 最终一致，官方列表更新可能有短暂传播延迟。

固定路径密码不是账户认证。知道完整 URL 的人可以访问列表；本 Worker 不保护列表中的实际 Anisette 服务器。使用 HTTPS，响应禁止缓存。Wrangler 配置默认关闭请求日志的持久化观测；控制台粘贴部署需手动关闭，因为 URL 中含密码；也不要在实时日志、浏览器历史、第三方反代日志中公开完整地址。私人配置只应存放在自己的 Cloudflare 运行时环境中。

## 故障排查

| 现象 | 检查方法 |
| --- | --- |
| 找不到 package.json 或静态文件 | 从仓库根目录部署 Workers，不选 Pages，构建命令留空 |
| Worker 名称不匹配 | 使 Wrangler 的 name 与实际 Worker 一致，一键部署会为副本配置 |
| 显示 Hello World | 检查访问域名和当前生效的部署版本 |
| 返回 404 | 确认 PATH_SECRET 已保存并部署、大小写正确、完整路径包含 /servers.json；未设置密码或路径错误时属于正常行为 |
| 503：Invalid CUSTOM_SERVERS configuration | 检查 JSON 与条目字段，修改变量并部署 |
| 503：Server list unavailable: KV_BINDING_MISSING | 确认当前生效的 Worker 绑定了名为 ANISETTE_KV 的 KV 命名空间 |
| 503：Server list unavailable: KV_READ_FAILED / KV_INVALID_SNAPSHOT | 检查绑定的命名空间、额度及 upstream 数据 |
| 503：Server list unavailable: UPSTREAM_FETCH_FAILED / UPSTREAM_HTTP_... / UPSTREAM_INVALID_RESPONSE | 检查官方列表连接、HTTP 状态或响应数据是否合法 |
| 重新部署后变量丢失 | 检查实际 Worker、运行时变量名称及类型、部署版本及 keep_vars = true；勿在 Wrangler 中设置私人默认值 |
| KV 未创建或缺少绑定 | A–C 检查 Wrangler 版本及部署权限；D 需手动创建并绑定 ANISETTE_KV |
| 官方列表不更新 | 控制台粘贴部署需确认已手动添加 Cron，再检查执行状态及 KV 中 upstream 的更新时间 |
| SideStore 登录失败 | 单独测试实际 Anisette 服务；列表正确不代表 Apple 认证成功 |

## 开发与验证

Node.js 22+。执行 `npm install`、`npm test` 和 `npx wrangler deploy --dry-run`。本地调试可使用 `npm run dev`，将测试变量放入被 Git 忽略的 `.dev.vars` 文件，切勿提交真实值。单元测试使用模拟上游与 KV；npm install 后可执行 `node scripts/runtime-smoke.mjs`，通过本地 workerd 运行时、模拟上游与真实本地 KV 进行验证。两种测试均不部署至 Cloudflare；dry-run 不代表真实线上部署成功。

官方参考：[一键部署](https://developers.cloudflare.com/workers/platform/deploy-buttons/)、[Wrangler 配置](https://developers.cloudflare.com/workers/wrangler/configuration/)、[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)。

[MIT 许可证](LICENSE)。本项目与 SideStore、Apple 无官方隶属关系。
