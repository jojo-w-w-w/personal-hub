# 部署操作手册（照着做，一步一勾）

项目位置：`D:\MyPersonalWebsite`
全流程约 30–40 分钟，分 5 段：**Supabase 建库 → 本地跑起来 → 推到 GitHub → Vercel 上线 → 上线后收尾**。
每一段末尾都有「✅ 做到这一步算成功」的检查点，做完再进下一段。

---

## 第 1 段：Supabase 建库（约 8 分钟）

1. 打开 <https://supabase.com> → 右上角 **Sign in**（用 GitHub 或邮箱注册都行）。
2. 进入控制台后点 **New project**：
   - **Organization**：默认那个即可
   - **Project name**：`personal-hub`
   - **Database Password**：点 **Generate a password**，然后**复制到记事本存好**（后面基本用不到，但丢了要重置）
   - **Region**：选 `Southeast Asia (Singapore)`（国内访问最快）
   - 点 **Create new project**，等 1–3 分钟，直到项目首页显示绿点 Ready。
3. 左侧菜单点 **SQL Editor** → **New query** → 打开本机文件 `D:\MyPersonalWebsite\supabase\schema.sql`，**全选复制**粘贴进去 → 点右下角 **Run**（或按 Ctrl+Enter）。
   - 期望输出：`Success. No rows returned`。
   - 如果报错，把报错原文发我。
4. 左侧菜单点 **Project Settings**（齿轮）→ **API**（新版在 **API Keys** / **Data API** 里）：
   - 复制 **Project URL**，形如 `https://abcdefghijkl.supabase.co`
   - 复制 **anon / public** key（很长的一串，`eyJ...` 开头）
   - 复制 **service_role** key（同样 `eyJ...` 开头，**这个绝对不能给别人、不能进前端**）
5. 左侧 **Authentication** → **Providers** → 确认 **Email** 是开启状态。
   - 建议把 **Confirm email** 关掉（本地测试省去收邮件），上线后可再打开。
6. 左侧 **Authentication** → **URL Configuration**：
   - **Site URL** 填 `http://localhost:3000`
   - **Redirect URLs** 里加一条 `http://localhost:3000/auth/confirm`

✅ **检查点**：SQL Editor 里执行 `select table_name from information_schema.tables where table_schema='public';` 能看到 `profiles, projects, posts, workflows, tasks, inbox_logs` 六张表。

---

## 第 2 段：本地跑起来（约 10 分钟）

### 2.1 填环境变量

1. 打开 `D:\MyPersonalWebsite` 文件夹。
2. 把 `.env.example` **复制一份**，重命名为 `.env.local`（注意：文件名以点开头，Windows 资源管理器默认隐藏扩展名，命名为 `.env.local` 即可，不要变成 `.env.local.txt`）。
   - 也可以在文件夹地址栏输入 `cmd` 回车，然后执行：`copy .env.example .env.local`
3. 用记事本打开 `.env.local`，把值填进等号后面（**等号两边不要加空格、不要加引号**）：

```
NEXT_PUBLIC_SUPABASE_URL=https://你的项目.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=第4步复制的 anon key
SUPABASE_SERVICE_ROLE_KEY=第4步复制的 service_role key
OWNER_USER_ID=先留空，2.3 之后再填
INGEST_SECRET=随便打一串 30 位以上的字母数字
LLM_API_KEY=先留空
```

### 2.2 安装依赖并启动

在 `D:\MyPersonalWebsite` 文件夹里，地址栏输入 `cmd` 回车，然后逐条执行：

```bat
npm install
npm run dev
```

看到 `▲ Next.js 16.4.6` 和 `Local: http://localhost:3000` 就是起来了（第一条命令要在有网络的情况下跑，约 1–3 分钟）。

### 2.3 注册账号并拿 UUID

1. 浏览器打开 <http://localhost:3000/login>。
2. 切到「注册」，用你的邮箱 + 密码（至少 6 位）注册。
3. 注册成功会自动登录，跳进 `/dashboard`。**如果提示邮箱未验证**，回 Supabase → Authentication → Users，把该用户 **Confirm** 一下。
4. 去 Supabase → **Authentication → Users**，复制你这行用户的 **UID**（形如 `8f3a...-...`）。
5. 把它填进 `.env.local` 的 `OWNER_USER_ID=`，然后**在 cmd 窗口按 Ctrl+C 停掉服务，再 `npm run dev` 重启**（环境变量改动必须重启）。

✅ **检查点**：`/` 能打开且不报「请配置 .env.local」；`/dashboard` 能记待办并刷新后仍在；开两个浏览器窗口，一个改待办，另一个 **1 秒内自动刷新**（Realtime 生效）。

---

## 第 3 段：推到 GitHub（约 8 分钟）

> 项目里已有 `.gitignore`，`.env.local` 和 `node_modules` 不会被传上去，安全。

### 方式 A：命令行（推荐，最稳）

1. 先在 <https://github.com/new> 建一个空仓库：名字 `personal-hub`，**不要**勾 Add README / .gitignore / license。
2. 在 `D:\MyPersonalWebsite` 里打开 cmd，逐条执行：

```bat
git init
git add .
git commit -m "feat: personal hub"
git branch -M main
git remote add origin https://github.com/你的用户名/personal-hub.git
git push -u origin main
```

第一次 push 会弹浏览器让你登录 GitHub，点 **Authorize** 即可。

### 方式 B：不想用命令行

1. 装 **GitHub Desktop**（<https://desktop.github.com>）→ 登录 → **File → Add local repository** → 选 `D:\MyPersonalWebsite`。
2. 如果提示 "not a git repository"，点 **create a repository** → 一路 Create。
3. 左下角写摘要 `feat: personal hub` → **Commit to main** → 右上 **Publish repository**（把 Private 取消勾选也可以，公开无所谓）。

✅ **检查点**：刷新 GitHub 网页，能看到 `src/`、`public/`、`README.md` 等文件；**看不到** `.env.local`（若能看到，说明 `.gitignore` 被删了，立即删掉那个文件并改密码）。

---

## 第 4 段：Vercel 上线（约 8 分钟）

1. 打开 <https://vercel.com> → **Continue with GitHub** 登录。
2. 点 **Add New… → Project** → 在列表里找到 `personal-hub` → **Import**。
3. 配置页保持默认即可（Framework 会自动识别 Next.js，Build Command `next build`，Output 默认）。
   **不要**改 Root Directory。
4. 展开 **Environment Variables**，逐条添加（名字必须一模一样，大小写敏感）：

| Name | Value | Environments |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 第 1 段复制的 Project URL | 全部三个 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key | 全部三个 |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key | 只勾 **Production** |
| `OWNER_USER_ID` | 你的 UUID | Production + Preview |
| `INGEST_SECRET` | 你定的密钥 | Production + Preview |
| `LLM_API_KEY` | 可留空 | Production（可选） |

5. 点 **Deploy**，等 1–3 分钟。看到 🎉 和 `https://personal-hub-xxx.vercel.app` 就是成功了。

✅ **检查点**：打开这个网址，主页正常显示；`/login` 能登录；`/dashboard` 能记待办。

---

## 第 5 段：上线后收尾（约 5 分钟，最容易漏）

1. **改 Supabase 的回调地址**（不改的话线上登录会失败）：
   - Supabase → Authentication → URL Configuration
   - **Site URL** 改成 `https://你的域名.vercel.app`
   - **Redirect URLs** 加上 `https://你的域名.vercel.app/auth/confirm`
   - 点 Save
2. **手机 / iPad 装成 App**：
   - iPhone / iPad：Safari 打开网址 → 底部「分享」→ **添加到主屏幕**
   - Android：Chrome 打开 → 右上角菜单 → **安装应用 / 添加到主屏幕**
   - 打开后是全屏无地址栏，图标是那个渐变 H。
3. **（可选）外部推送测试**：

```bat
curl -X POST https://你的域名.vercel.app/api/ingest ^
  -H "content-type: application/json" ^
  -H "x-ingest-secret: 你的INGEST_SECRET" ^
  -d "{\"text\":\"明天下午3点给客户回邮件 #工作\",\"source\":\"feishu\"}"
```

   返回 `{"ok":true,"created":1,...}` 就通了；去 `/dashboard` 右上角「数据源」能看到这条推送记录。
4. **以后改代码怎么上线**：改完 → `git add . && git commit -m "xxx" && git push` → Vercel 自动重新部署，不用手动操作。

---

## 常见问题

| 现象 | 原因 / 解决 |
|---|---|
| 页面显示「请配置 .env.local」 | `.env.local` 没建或变量名拼错；改完必须重启 `npm run dev` |
| `npm run dev` 报端口被占用 | 换端口：`npm run dev -- -p 3001` |
| 登录后马上掉线 | Supabase 的 Site URL / Redirect URLs 没配对（第 5 段第 1 条） |
| 记了待办刷新就没了 | `OWNER_USER_ID` 没填，或没执行 `supabase/schema.sql`（RLS 拦截） |
| Vercel 构建失败 | 看构建日志第一条红色报错；常见是环境变量名写错 |
| 想改成自己的域名 | Vercel → Settings → Domains → 添加域名，然后回 Supabase 把 Site URL 换成新域名 |

---

## Windows 本机运行排错（已在本机实测并修好）

### 最省事的做法：双击脚本

项目根目录里有两个 `.cmd`，双击即可，不用管任何环境配置：

| 双击这个 | 作用 |
|---|---|
| `install-deps.cmd` | 检查 Node 版本 → 安装依赖（第一次用） |
| `start-dev.cmd` | 缺依赖会先装，然后启动服务器并提示打开 <http://localhost:3000> |

关闭：在黑色窗口里按 **Ctrl + C**（或直接关窗口）。

### 三个真实的坑（都已修好，换电脑时会再遇到）

**坑 1：`npm` 不是内部或外部命令**
你的 Node.js 装在 `D:\My_Coding\Node.js`，但没加进系统 PATH，所以命令行找不到 `npm`。
已修复：把该目录追加到了「当前用户 PATH」。**改完要关掉所有终端窗口重新打开**才生效。
验证：新开 cmd，输入 `node -v` 应显示 `v26.14.0`。

**坑 2：`无法加载文件 …npm.ps1，因为在此系统上禁止运行脚本`**
本机 PowerShell 的执行策略是 Restricted（默认），所以 `npm` 在 PowerShell 里会被拦。
三种解法，任选一种：
- 最简单：用 **cmd**（不是 PowerShell），或直接双击 `start-dev.cmd`；
- 在 PowerShell 里写 `npm.cmd run dev`（带 `.cmd` 就绕过脚本限制）；
- 或一次性放开（只影响当前用户，安全）：
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

**坑 3：`…\next-swc.win32-x64-msvc.node is not a valid Win32 application` + `Turbopack is not supported on this platform`**
这是原生编译模块下载/解压不完整（典型原因：安装过程被中断、断网、杀软拦截）。
修复（注意 `node_modules` 有两万多个文件，别用手点删除）：

```bat
cd /d D:\MyPersonalWebsite
rmdir /s /q node_modules
del /q package-lock.json
npm install
```

如果 `npm install` 报 `npm error Invalid Version:`，说明 npm 和 pnpm 装的目录混在一起了，上面这套清理操作同样能解决。

### 正确的首次运行顺序

```bat
:: 1) 打开 cmd（开始菜单输入 cmd 回车），进入项目
cd /d D:\MyPersonalWebsite

:: 2) 复制环境变量模板，再用记事本填值
copy .env.example .env.local
notepad .env.local

:: 3) 安装依赖（约 40 秒，共 369 个包）
npm install

:: 4) 启动
npm run dev
```

看到 `✓ Ready in xxx ms` 和 `Local: http://localhost:3000` 就成功了，浏览器打开这个地址。
停止服务：`Ctrl + C`（按一次不行就按两次，或直接关窗口）。

### 已验证的健康状态（本机实测）

| 检查项 | 结果 |
|---|---|
| `npm install` | 成功，369 个包，0 错误 |
| `npm run build` | 成功，9 条路由全部生成 |
| `npm run dev` | 1 秒内就绪 |
| `/`、`/kb`、`/workflows`、`/login` | HTTP 200 |
| `/dashboard`（未登录） | 307 自动跳 `/login`（符合预期） |
| `.env.local` 是否被识别 | 已识别（页面没出现「尚未连接 Supabase」提示） |

---

## 时区约定（东八区）

线上（Vercel）的服务端时区是 **UTC+0**，而本机是 UTC+8。所有「明天 19:00」「今晚 22:00」「本周五」这类中文时间，
都由 `src/lib/timezone.ts` 统一按 **Asia/Shanghai（固定 +08:00）** 换算成绝对时刻再入库，
所以同一条待办在电脑、iPad、手机上看到的时间完全一致。

- 写入：解析器给出标准 UTC ISO 字符串（如 `2026-12-02T11:00:00.000Z`），数据库字段为 `timestamptz`。
- 读取：前端转回北京时间显示，例如 `12-02 19:00`。
- 大模型路径：`/api/extract` 会把「当前北京时间」和「必须带 +08:00」写进提示词；
  万一大模型漏了时区后缀，`normalizeDue()` 会补上 `+08:00` 再解析，不会退化成 UTC。
- 中国大陆 1991 年后无夏令时，固定 +08:00 恒等成立，不依赖运行时的时区数据库。

验证方法（本地即可复现线上环境）：

```bat
set TZ=UTC
npx next dev -p 3100
:: 另一个窗口
curl -X POST http://127.0.0.1:3100/api/extract -H "content-type: application/json" -d "{\"text\":\"明天19:00 交周报\"}"
```

返回 `"due_at":"2026-12-02T11:00:00.000Z"`（= 北京时间 12 月 2 日 19:00）即为正确。

## 文章 / 复盘里插图

知识库的编辑器支持三种插法：点工具栏「插入图片」选文件、直接 **Ctrl+V 粘贴截图**、把图片**拖进输入框**。

流程：浏览器先压图（长边 ≤2000px，超长截图按宽度 1400px，先降画质再缩尺寸，目标 ≤1.6MB）→ `POST /api/upload`
→ 服务端用 `service_role` 写进 Supabase Storage 的 `post-images` 桶（首次自动创建，公开读）
→ 正文里只插一行短链接 `![说明](https://<项目>.supabase.co/storage/v1/object/public/post-images/…)`。

- 正文不再出现一屏 base64，多端同步、复制 Markdown、导出 `.md` / `.doc` 都很轻。
- 阅读时**点图片即可放大**（灯箱），支持「在新标签页打开原图」和「下载原图」。
- 上传要求：已登录 + 服务端配了 `SUPABASE_SERVICE_ROLE_KEY`；桶名可用 `IMAGE_BUCKET` 改，默认 `post-images`。
- `supabase/storage.sql` 变成**可选**：只有在你想自己预建桶、或改成浏览器直传时才需要执行。
- 旧文章里已经内嵌的 base64 图片仍然能正常显示和导出，不受影响。

> 图片走的是公开读的桶：链接知道就能看，但链接带随机串、不可枚举。介意的话把桶改私有，再给 `storage.objects`
> 加一条 `authenticated` 的 select 策略（那样未登录访客就看不到正文图了）。



