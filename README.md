# Personal Hub · 个人综合中台

一个可以直接部署到 Vercel 的个人综合中台：**待办工作台 / 主页与作品 / 知识库与复盘 / AI 工具箱** 四个模块，数据全部存在 Supabase Postgres，待办与文章通过 Supabase Realtime 多端秒级同步，PC / iPad / 手机三端自适应，并支持「添加到主屏幕」当原生 App 用。

技术栈：**Next.js 16（App Router + Turbopack）· TypeScript · Tailwind CSS v4 · Supabase（Postgres + Auth + Realtime）**。

---

## 1. 目录结构（按职责分类）

```
MyPersonalWebsite/
├─ supabase/
│  └─ schema.sql              # 建表 + RLS + 触发器 + Realtime 发布（可重复执行）
├─ public/
│  ├─ manifest.webmanifest    # PWA 清单（图标 / shortcuts / standalone）
│  ├─ sw.js                   # Service Worker（离线壳 + 静态资源缓存）
│  └─ icons/                  # 192 / 512 / maskable / apple-touch / favicon
├─ scripts/
│  └─ generate-icons.py       # 重新生成 PWA 图标（Pillow + numpy）
├─ src/
│  ├─ app/                    # 路由：/ ─ /dashboard ─ /kb ─ /workflows ─ /login ─ /auth/confirm
│  │  ├─ api/ingest/          # 外部推送入口（飞书 / 邮箱 / QQ / n8n）
│  │  ├─ api/extract/         # 文本 → 结构化任务（大模型优先，本地规则兜底）
│  │  ├─ globals.css          # 设计令牌 + 三套背景质感 + 玻璃卡 + 全端布局
│  │  └─ layout.tsx           # PWA meta、主题首帧脚本、Providers 与外壳
│  ├─ components/
│  │  ├─ shell/               # AppShell / SideNav(PC) / TopBar(iPad) / MobileTabBar(手机) / 主题面板 / 账号面板
│  │  ├─ providers/           # AuthProvider / ThemeProvider / ToastProvider
│  │  ├─ ui/                  # Modal、primitives（StatCard、EmptyState、Segmented…）
│  │  └─ pwa/                 # Service Worker 注册
│  ├─ lib/
│  │  ├─ supabase/            # client(浏览器) / server(Cookie) / admin(service_role) / middleware / config
│  │  ├─ data/                # 浏览器数据层（CRUD + 乐观更新）+ server-queries（首屏只读）
│  │  ├─ parse/quick-parse.ts # 内置中文时间解析器（服务端与浏览器共用）
│  │  ├─ modules.ts           # 导航注册表（唯一入口，加模块只改这里）
│  │  ├─ export.ts            # Markdown 复制 / .md 下载 / Word 兼容 .doc 导出
│  │  ├─ realtime.ts          # Realtime 订阅封装
│  │  ├─ types.ts constants.ts utils.ts
│  ├─ modules/
│  │  ├─ tasks/               # 待办工作台：收集箱 / Top3 / 列表 + 7 天时间轴 / 数据源弹窗
│  │  ├─ home/                # 主页与作品：名片、Now 清单、作品集、在线编辑
│  │  ├─ kb/                  # 知识库与复盘：文章 / 日周项目复盘、模板、导入已完成待办
│  │  └─ workflows/           # AI 工具箱：分类 / 搜索 / 公开控制 / 一键复制
│  └─ middleware.ts           # 刷新登录态 + 未登录拦截 /dashboard
├─ .env.example
└─ README.md
```

---

## 2. `.env.local` 需要填什么

复制模板后逐项填写（`cp .env.example .env.local`，Windows 可用 `copy .env.example .env.local`）：

| 变量 | 必填 | 从哪里拿 | 说明 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase → Project Settings → API → Project URL | 形如 `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | 同上 → anon / publishable key | 可暴露给浏览器，受 RLS 保护 |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | 同上 → service_role key | **只给 `/api/ingest` 用，不要加 `NEXT_PUBLIC_` 前缀** |
| `OWNER_USER_ID` | ✅ | Supabase → Authentication → Users 里你自己的 UUID | 外部推送的待办都记在这个账号名下 |
| `INGEST_SECRET` | ✅ | 自己定一串随机字符串 | 推送时放在 `x-ingest-secret` 头里 |
| `LLM_API_KEY` | ⬜ 可选 | 任意 OpenAI 兼容网关 | 不填则 `/api/extract` 自动降级为内置中文时间解析器 |
| `LLM_BASE_URL` | ⬜ 可选 | 默认 `https://api.openai.com/v1` | 兼容 DeepSeek / 通义 / 自建网关 |
| `LLM_MODEL` | ⬜ 可选 | 默认 `gpt-4o-mini` | 换成你网关里的模型名 |

> 没填前两个变量时，页面不会白屏：会显示「请配置 .env.local」的引导卡片，登录页也会给出同样的提示。

### Supabase 初始化（只需一次）

1. 新建项目，打开 **SQL Editor**，把 `supabase/schema.sql` 全文粘贴执行。
   脚本会建 6 张表、开启 RLS、创建 `updated_at` 触发器与 `auth.users → profiles` 自动建档函数，并把 `tasks`、`posts` 加入 Realtime 发布。
2. **Authentication → Providers → Email** 保持开启；本地开发建议关掉 *Confirm email*，省去收信环节。
3. **Authentication → URL Configuration**：
   - Site URL：本地填 `http://localhost:3000`，上线后改成 `https://你的域名`
   - Redirect URLs 追加：`http://localhost:3000/auth/confirm`、`https://你的域名/auth/confirm`
4. 注册一个账号（`/login` 页可直接注册），登录后到 **Users** 表复制你的 UUID 填进 `OWNER_USER_ID`。

---

## 3. 本地启动

```bash
npm install      # 已安装过可跳过（仓库带 pnpm-lock.yaml，用 pnpm i 亦可）
npm run dev      # http://localhost:3000
```

> 仓库里带的是 `pnpm-lock.yaml`，Vercel 会据此自动用 pnpm 安装；本地用 npm 也完全兼容。

其他命令：

```bash
npm run build    # 生产构建（TypeScript 类型检查 + 路由生成）
npm run start    # 本地跑生产产物
```

第一次访问的顺序建议：`/login` 注册 → `/` 补名片 → `/dashboard` 记第一条待办 → `/kb` 写第一篇速记。

---

## 4. 推到 GitHub 并部署到 Vercel

```bash
git init
git add .
git commit -m "feat: personal hub"
git remote add origin https://github.com/<你的账号>/<仓库名>.git
git push -u origin main
```

Vercel → **Add New → Project → Import Git Repository** → Framework 自动识别 Next.js → 在 **Environment Variables** 里逐项核对：

| Vercel 变量名 | 对应本地 | Environment |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 同 | Production / Preview / Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 同 | Production / Preview / Development |
| `SUPABASE_SERVICE_ROLE_KEY` | 同 | **Production**（Preview 可不加，避免密钥扩散） |
| `OWNER_USER_ID` | 同 | Production / Preview |
| `INGEST_SECRET` | 同 | Production / Preview |
| `LLM_API_KEY` | 同（可选） | Production（可选） |
| `LLM_BASE_URL` / `LLM_MODEL` | 同（可选） | Production（可选） |

**上线后还要做两件事（最容易漏）**：

1. 回到 Supabase → Authentication → URL Configuration，把 Site URL 改成 Vercel 域名，并把 `https://<你的域名>/auth/confirm` 加进 Redirect URLs。
2. 手机 / iPad 打开线上地址 → Safari「分享 → 添加到主屏幕」，或 Chrome「安装应用」。全屏运行依赖 `manifest.webmanifest` 与 `viewport-fit=cover`，已随项目配好。

> `SUPABASE_SERVICE_ROLE_KEY` 一旦泄露等于数据库裸奔：只放在服务端环境变量里，别提交、别加 `NEXT_PUBLIC_`。
> `.gitignore` 已忽略 `.env*`，只保留 `.env.example`。

---

## 5. 外部推送（飞书 / 邮箱 / QQ / n8n → 待办）

```bash
curl -X POST https://<你的域名>/api/ingest \
  -H "content-type: application/json" \
  -H "x-ingest-secret: $INGEST_SECRET" \
  -d '{"text":"明天下午3点给客户回邮件 #工作\n今晚22:00 复盘本周","source":"feishu"}'
```

返回示例：

```json
{ "ok": true, "created": 2, "tasks": [ { "id": "…", "title": "给客户回邮件", "due_at": "2026-12-01T07:00:00.000Z" } ] }
```

- 一次可传多行，按换行拆成多条待办；解析不到时间也能落库（`due_at` 为空）。
- 请求会同时写入 `inbox_logs`，工作台右上角「数据源」弹窗里能看到每次推送的原文、解析条数与错误。
- `GET /api/ingest` 会返回自描述的使用说明，方便在 n8n / 快捷指令里自检。

内置中文时间解析器支持：`今晚22:00`、`明天下午3点`、`本周五`、`下周一`、`3天后`、`2小时后`、`12月5日`、`5号`、`周末`、`月底`、`#标签`、`紧急/不急`。

---

## 6. 一些实现约定

- **导航只改一处**：`src/lib/modules.ts` 注册了 4 个模块，新增模块时同时给出 `icon`、`href`、`requiresAuth`，侧栏、顶栏、手机 Tab 会自动跟随。
- **首屏与服务端分层**：`src/lib/data/server-queries.ts` 给 Server Component 取首屏数据；`src/lib/data/*` 是浏览器端数据层（带乐观更新 + Realtime）。服务端页面不要直接调用 `src/lib/data/*`。
- **Realtime**：`tasks` 与 `posts` 表订阅 `postgres_changes`，按 `owner_id` 过滤，多端修改 260ms 防抖后自动静默刷新。
- **外观偏好**：`profiles.theme_pref`（aurora / warm / minimal）与 `color_mode`（light / dark / system）在登录后 900ms 防抖写回云端，换设备也能带走。
- **Next 16 提示**：`src/middleware.ts` 在本版本仍可用，但官方已改名为 `proxy`（构建时会打印一条 deprecated 警告，不影响运行）。要升级可执行 `npx @next/codemod@canary middleware-to-proxy .`，把文件改名为 `src/proxy.ts` 即可。
- **颜色**：全部走 CSS 变量（`--accent`、`--surface`…），深色模式由 `<html data-mode="dark">` 驱动，不要硬编码十六进制色值。
