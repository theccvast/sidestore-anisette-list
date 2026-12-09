# SideStore Anisette List

[English](README.md) | 简体中文

基于 Cloudflare Workers 的自托管 SideStore Anisette 服务器列表。自动同步官方列表、合并私人服务器，并通过固定密码路径提供访问。本项目是独立项目，**不是 Anisette 认证服务端**。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/theccvast/sidestore-anisette-list)

## 快速部署

1. 点击上方部署按钮，登录 Cloudflare 并授权 GitHub。Cloudflare 会在你的账户中创建仓库副本、配置 KV 并部署 Worker，不需要手动 Fork。副本不会自动跟随本项目的代码更新。
2. 进入已部署 Worker 的 **Settings（设置）→ Variables and Secrets（变量和密钥）**，配置下面的运行时变量并部署生效。不要设置在构建环境变量中。运行时不需要 GitHub Token 或 Cloudflare API Token。
3. 使用自己的域名和密码访问 `https://YOUR-WORKER-DOMAIN/PATH_SECRET/servers.json`，然后将完整地址填入 SideStore 的 Anisette **服务器列表 URL** 配置中并刷新列表。

首次部署不要求提前设置密码。没有设置密码时，所有 HTTP 请求均返回 404，不公开列表。

### 运行时配置

| 名称 | 类型 | 是否必需 | 说明 |
| --- | --- | --- | --- |
| `PATH_SECRET` | Secret（密钥） | 访问时必需 | 自行设置的非空密码，区分大小写，无人为长度限制 |
| `CUSTOM_SERVERS` | Secret（密钥） | 否 | 包含 `servers` 数组的 JSON；不设置或填空数组时仅返回官方列表 |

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

### 手动连接 GitHub 仓库

选择 **Workers**，而非 Pages。导入自己的仓库或模板副本。

| 配置项 | 值 |
| --- | --- |
| Worker 名称 | `sidestore-anisette-list`（其他名称须修改自己副本中 `wrangler.toml` 的 `name`） |
| 生产分支 | `main` |
| 构建目录 | 默认（仓库根目录） |
| Build Command | 留空 |
| Deploy Command | `npx wrangler deploy` |

package.json 固定 Wrangler 4.172.1，支持自动创建 KV。模板中不写入账户专属 KV ID。部署身份需有创建 KV 的权限。若自动创建不可用，可手动创建命名空间，在**自己的部署副本**中为 `ANISETTE_KV` 填入 ID。

一键部署可能将资源 ID、名称写入新副本；直接 Git 部署的自动绑定 ID 可以保存在 Cloudflare。不要将运行时私人变量提交到仓库。

迁移已有 Worker 时，先在部署副本中匹配原 Worker 名称、保留原域名，检查运行时变量并部署新 KV 绑定。确认新部署可用后再停止旧同步工作流。新建一键部署的 Worker 不会自动继承旧域名。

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

固定路径密码不是账户认证。知道完整 URL 的人可以访问列表；本 Worker 不保护列表中的实际 Anisette 服务器。使用 HTTPS，响应禁止缓存。默认关闭请求日志的持久化观测，因为 URL 中含密码；也不要在实时日志、浏览器历史、第三方反代日志中公开完整地址。私人配置只应存放在自己的 Cloudflare 运行时环境中。

## 故障排查

| 现象 | 检查方法 |
| --- | --- |
| 找不到 package.json 或静态文件 | 从仓库根目录部署 Workers，不选 Pages，构建命令留空 |
| Worker 名称不匹配 | 使 Wrangler 的 name 与实际 Worker 一致，一键部署会为副本配置 |
| 显示 Hello World | 检查访问域名和当前生效的部署版本 |
| 返回 404 | 确认 PATH_SECRET 已保存并部署、大小写正确、完整路径包含 /servers.json；未设置密码或路径错误时属于正常行为 |
| 503：Invalid CUSTOM_SERVERS configuration | 检查 JSON 与条目字段，修改变量并部署 |
| 503：Server list unavailable | 检查 KV 绑定、额度、官方服务可达性 |
| 重新部署后变量丢失 | 检查实际 Worker、运行时 Secret 类型、部署版本及 keep_vars = true；勿在 Wrangler 中设置私人默认值 |
| KV 未创建 | 检查 Wrangler 版本、部署权限与 Bindings |
| 官方列表不更新 | 检查 Cron、执行状态以及 KV 中 upstream 的更新时间 |
| SideStore 登录失败 | 单独测试实际 Anisette 服务；列表正确不代表 Apple 认证成功 |

## 开发与验证

Node.js 22+。执行 `npm install`、`npm test` 和 `npx wrangler deploy --dry-run`。本地调试可使用 `npm run dev`，将测试变量放入被 Git 忽略的 `.dev.vars` 文件，切勿提交真实值。自动测试使用模拟上游与 KV；dry-run 不代表真实线上部署成功。

官方参考：[一键部署](https://developers.cloudflare.com/workers/platform/deploy-buttons/)、[Wrangler 配置](https://developers.cloudflare.com/workers/wrangler/configuration/)、[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)。

[MIT 许可证](LICENSE)。本项目与 SideStore、Apple 无官方隶属关系。
