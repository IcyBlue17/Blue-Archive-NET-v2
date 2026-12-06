# Blue Archive NET

自部署 [AquaDX](https://github.com/HakuroInc/AquaDX) / SorutoDX 实例的网页端：查成绩、管理卡片与机台、修改游戏内设置，以及 SorutoDX 的管理后台。

技术栈：React 19 · Vite · Tailwind CSS v4 · TanStack Query · React Router 7，用 [bun](https://bun.sh) 管理依赖。

## 快速开始

```bash
bun install
bun run dev          # http://localhost:5173，/api 代理到 api.devProxyTarget
```

没有后端时可以用演示模式，全部数据来自内置 mock，不会发出任何请求：

```bash
VITE_MOCK_DEMO=1 bun run dev
```

其他命令：

| 命令 | 作用 |
| --- | --- |
| `bun run build` | 类型检查并构建到 `dist/` |
| `bun run preview` | 本地预览构建结果 |
| `bun run lint` | ESLint |

## 配置

站点配置都在 `site.config.json`（字段说明见 `site.config.schema.json`），构建时打包进前端。常用字段：

| 字段 | 说明 |
| --- | --- |
| `app.name` / `app.title` / `app.description` | 站点名称、浏览器标题、描述 |
| `app.logoPath` / `app.markPath` | 页头 Logo 或方形图标，留空用内置图标 |
| `app.defaultLocale` | `zh` / `en` / `ja`；浏览器语言为日语时会自动选 `ja` |
| `api.host` | 后端地址。留空表示与前端同域（推荐，由反向代理转发 `/api`） |
| `api.dataHost` | 静态游戏数据（`/d/{game}/00/all-music.json` 等）所在的主机。SorutoDX 不提供这些文件，默认用 AquaDX 的公开数据 |
| `api.devProxyTarget` | `bun run dev` 时 `/api` 代理到哪里 |
| `connection.primary` / `connection.accel` | 接入配置页里给玩家看的游戏服务器地址；留空时用当前站点的域名 |
| `api.dataHost` | 公开游戏数据：`/d/{game}/00/all-music.json`、`all-items.json` 和歌曲封面 `/d/{game}/music/*.png`，默认 `https://aquadx.net` |
| `assets.chu3Base` / `mai2Base` / `on9Base` | 收藏品素材包（名牌、头像、角色、框、舞台……）的地址，和旧版 `VITE_*_ASSET_BASE` 同义；可以是 `/chu3-assets` 这样的同域路径，也可以是完整 URL。**不填就没有收藏品图片**（只显示名字），封面不受影响 |
| `assets.imageHost` | 素材走单独的图片域名时填这里，相对路径会拼到它后面 |
| `assets.imageAuth` 与 `assets.imageCookie*` | 图片服务器需要登录时，前端会把令牌写进这个 Cookie |
| `auth.turnstileSiteKey` | Cloudflare Turnstile 站点密钥；填写后登录、注册、找回密码会显示人机验证 |
| `community.*` | Discord / Telegram / QQ / GitHub 链接，显示在未登录首页 |
| `analytics.umamiScriptUrl` / `umamiWebsiteId` | 可选的 Umami 统计 |
| `sentry.dsn` | Sentry 项目的 DSN。这是打进前端的公开标识，不是密钥。留空则不上报 |
| `sentry.tracesSampleRate` | 性能追踪采样，`0` 到 `1`。默认 `1`（全部记录） |
| `matching.chu3` | CHUNITHM 全国对战匹配服务器预设，在「设置 → 游戏设置」里可一键选择 |
| `features.sorutoSdx` | 后端是 SorutoDX 时为 `true`，启用 `/api/sdx` 的管理与审核功能 |

环境变量会覆盖对应的配置（变量名与旧版前端一致，旧部署的 Vercel 变量可以直接沿用）：

| 变量 | 覆盖 |
| --- | --- |
| `VITE_APP_NAME` | `app.name` / `app.title`（也改网页标题） |
| `VITE_AQUA_HOST` | `api.host` |
| `VITE_OAUTH_HOST` | `api.oauthHost` |
| `VITE_DATA_HOST` | `api.dataHost` |
| `VITE_DEV_PROXY_TARGET` | `api.devProxyTarget` |
| `VITE_AQUA_CONNECTION` / `VITE_AQUA_CONNECTION_ACCEL` | `connection.primary` / `connection.accel` |
| `VITE_IMAGE_HOST` | `assets.imageHost` |
| `VITE_IMAGE_AUTH`（旧名 `VITE_IMAGE_AUTHING`） | `assets.imageAuth`，`1` / `true` / `on` 为开 |
| `VITE_IMAGE_COOKIE_NAME` / `_DOMAIN` / `_PATH` / `_SAMESITE` / `_SECURE` / `_MAX_AGE` | `assets.imageCookie*` |
| `VITE_CHU3_ASSET_BASE` / `VITE_MAI2_ASSET_BASE` / `VITE_ON9_ASSET_BASE` | `assets.chu3Base` / `mai2Base` / `on9Base` |
| `VITE_TURNSTILE_SITE_KEY` | `auth.turnstileSiteKey` |
| `VITE_DISCORD_INVITE` / `VITE_TELEGRAM_INVITE` / `VITE_QQ_INVITE` / `VITE_GITHUB_REPOSITORY` | `community.*` |
| `VITE_UMAMI_SCRIPT_URL` / `VITE_UMAMI_WEBSITE_ID` | `analytics.*` |
| `VITE_SENTRY_DSN` | `sentry.dsn`。设成空字符串可以关掉上报 |
| `VITE_SENTRY_TRACES_SAMPLE_RATE` | `sentry.tracesSampleRate`，`0` 到 `1` |
| `VITE_MOCK_DEMO` | 设为 `1` 进入演示模式 |

构建时如果同时设置了 `SENTRY_AUTH_TOKEN`、`SENTRY_ORG`、`SENTRY_PROJECT`，Vite 会把 source map 上传到 Sentry，然后从产物里删掉。这三个只在构建机上用，不要写进前端。`SENTRY_ORG` 和 `SENTRY_PROJECT` 是 Sentry 后台的组织 slug 和项目 slug。Auth Token 在 Sentry 的 Settings → Auth Tokens 里创建，需要 project 和 release 的写权限。

`/d/{game}/...` 静态数据（all-music.json、all-items.json、歌曲封面）按旧版前端的顺序找：CHUNITHM / maimai 先找各自的 `*_ASSET_BASE`（相对路径时拼在 `VITE_IMAGE_HOST` 后面），再找 `VITE_DATA_HOST`，最后找 `https://aquadx.net`。

## 部署

`bun run build` 之后把 `dist/` 当作静态站点发布即可，所有未知路径都要回退到 `index.html`（单页应用）。仓库自带 `vercel.json`，也可以直接 `bun run deploy` 发到 Vercel。

推荐让前端和后端同域，例如 Nginx：

```nginx
location /api/ { proxy_pass http://127.0.0.1:8080; }
location /     { try_files $uri /index.html; }
```

## 与后端的约定

- `/api/v2/*` 与 AquaDX 完全一致：令牌放在 `token` 查询参数里，密码等敏感字段用表单体（`application/x-www-form-urlencoded`）发送。
- `/api/sdx/*` 是 SorutoDX 的新接口，令牌放在 `Authorization: Bearer` 头里。
- 后端返回的英文错误信息会在前端翻译成当前语言（`src/lib/errors.ts`）。

更完整的接口清单见 `API_CONTRACT.md`。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/api` | 请求封装与接口类型 |
| `src/lib` | 配置、登录状态、多语言、格式化等 |
| `src/components` | 通用组件，`ui/` 是基础控件 |
| `src/layouts` | 页面外壳（侧栏、页头） |
| `src/pages` | 各页面；`games/` 是游戏数据，`admin/` 是管理后台 |
| `src/mock` | 演示模式用的假数据，只在 `VITE_MOCK_DEMO` 时加载 |

## 多语言

界面支持简体中文、English、日本語。固定文案在 `src/lib/i18n.tsx` 的 `MESSAGES` 里；页面里的 `bi('中文', 'English')` 会在日语下按英文查 `src/lib/i18n.ja.ts`，新增 `bi()` 文案后记得补上日语。
