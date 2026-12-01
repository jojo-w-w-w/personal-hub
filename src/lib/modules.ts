import {
  BookOpenText,
  House,
  ListChecks,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

/**
 * 全站唯一的导航注册表。
 * 新增一个模块 = 在 MODULES 里加一条 + 新建同名路由目录，侧栏 / 移动端 Tab 会自动出现。
 */
export type ModuleKey = "tasks" | "home" | "kb" | "workflows";

export interface HubModule {
  key: ModuleKey;
  href: string;
  /** 侧栏 / 桌面端完整名称 */
  label: string;
  /** 手机底部 Tab 的短名称 */
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  /** 未登录访客是否可访问（私有模块由 middleware 拦到 /login） */
  requiresAuth: boolean;
  /** 是否出现在手机底部 4 Tab 里 */
  inMobileTabs: boolean;
  /** 卡片 / 图标的强调色（Tailwind 渐变） */
  accent: string;
  /** 页面副标题（工作台头部展示） */
  tagline: string;
}

export const MODULES: HubModule[] = [
  {
    key: "tasks",
    href: "/dashboard",
    label: "待办工作台",
    shortLabel: "待办",
    description: "收集箱、今日聚焦、截止日看板，多端实时同步。",
    icon: ListChecks,
    requiresAuth: true,
    inMobileTabs: true,
    accent: "from-indigo-500/90 to-sky-400/90",
    tagline: "把零散通知收进来，只剩今天该做的事。",
  },
  {
    key: "home",
    href: "/",
    label: "主页与作品",
    shortLabel: "主页",
    description: "个人名片、Now 清单与作品集。",
    icon: House,
    requiresAuth: false,
    inMobileTabs: true,
    accent: "from-amber-500/90 to-rose-400/90",
    tagline: "一句话介绍自己，再用作品说话。",
  },
  {
    key: "kb",
    href: "/kb",
    label: "知识库与复盘",
    shortLabel: "知识库",
    description: "公开文章与私有复盘，一键导出 Markdown / Word。",
    icon: BookOpenText,
    requiresAuth: false,
    inMobileTabs: true,
    accent: "from-emerald-500/90 to-teal-400/90",
    tagline: "公开输出文章，私下留一份复盘。",
  },
  {
    key: "workflows",
    href: "/workflows",
    label: "AI 工具箱",
    shortLabel: "工具箱",
    description: "提示词模板、模型评测、自动化脚本与工具配置。",
    icon: WandSparkles,
    requiresAuth: false,
    inMobileTabs: true,
    accent: "from-violet-500/90 to-fuchsia-400/90",
    tagline: "把验证过的好用配方，攒成自己的军火库。",
  },
];

export const MOBILE_TABS = MODULES.filter((m) => m.inMobileTabs);

export function getModule(key: ModuleKey): HubModule {
  const found = MODULES.find((m) => m.key === key);
  if (!found) throw new Error(`Unknown module: ${key}`);
  return found;
}

/** 路由高亮：首页必须精确匹配，其余按前缀匹配。 */
export function isActiveModule(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function moduleForPath(pathname: string): HubModule | undefined {
  return MODULES.find((m) => isActiveModule(m.href, pathname));
}
