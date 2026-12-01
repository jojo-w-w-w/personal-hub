import type {
  ColorMode,
  PostStatus,
  ProjectStatus,
  ReviewType,
  TaskPriority,
  TaskSource,
  TaskStatus,
  ThemeStyle,
  WorkflowCategory,
} from "@/lib/types";

interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export const TASK_STATUSES: Option<TaskStatus>[] = [
  { value: "todo", label: "待办" },
  { value: "doing", label: "进行中" },
  { value: "done", label: "已完成" },
];

export const TASK_PRIORITIES: Option<TaskPriority>[] = [
  { value: "high", label: "高", hint: "今天必须推进" },
  { value: "normal", label: "中", hint: "正常节奏" },
  { value: "low", label: "低", hint: "有空再说" },
];

export const TASK_SOURCES: Option<TaskSource>[] = [
  { value: "manual", label: "手动" },
  { value: "feishu", label: "飞书" },
  { value: "email", label: "邮箱" },
  { value: "qq", label: "QQ" },
  { value: "n8n", label: "n8n" },
  { value: "ai", label: "AI 收集箱" },
];

export const POST_STATUSES: Option<PostStatus>[] = [
  { value: "draft", label: "速记草稿" },
  { value: "ongoing", label: "持续更新" },
  { value: "done", label: "已完结" },
];

export const REVIEW_TYPES: Option<ReviewType>[] = [
  { value: "daily", label: "日复盘" },
  { value: "weekly", label: "周复盘 KPT" },
  { value: "project", label: "项目复盘" },
];

export const WORKFLOW_CATEGORIES: Option<WorkflowCategory>[] = [
  { value: "prompt", label: "提示词模板" },
  { value: "eval", label: "模型评测" },
  { value: "automation", label: "自动化脚本" },
  { value: "config", label: "工具配置" },
];

export const PROJECT_STATUSES: Option<ProjectStatus>[] = [
  { value: "building", label: "在造" },
  { value: "shipped", label: "已上线" },
  { value: "archived", label: "归档" },
];

export const THEME_STYLES: Option<ThemeStyle>[] = [
  { value: "aurora", label: "极光点阵", hint: "流动的极光 + 细点阵" },
  { value: "warm", label: "暖纸网格", hint: "暖色纸张 + 方格" },
  { value: "minimal", label: "极简点纹", hint: "近白底 + 稀疏圆点" },
];

export const COLOR_MODES: Option<ColorMode>[] = [
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
  { value: "system", label: "跟随系统" },
];

/** 任意 option 列表 → 值取标签，找不到时回退成原值。 */
export function optionLabel<T extends string>(
  options: Option<T>[],
  value: T | null | undefined,
): string {
  if (!value) return "—";
  return options.find((o) => o.value === value)?.label ?? value;
}

export const DEFAULT_TAGS = ["技术", "产品", "AI", "方法论", "生活"];

export const APP_NAME = "Personal Hub";
export const APP_NAME_CN = "个人综合中台";
export const APP_DESCRIPTION =
  "一个跑在 Vercel + Supabase 上的个人综合中台：待办工作台、作品集、知识库与 AI 工具箱，多端实时同步。";
