import type { Metadata } from "next";

import { TasksWorkbench } from "@/modules/tasks/TasksWorkbench";

export const metadata: Metadata = {
  title: "待办工作台",
  description: "AI 收集箱、今日聚焦 Top 3 与截止日看板，多端实时同步。",
};

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <TasksWorkbench />;
}
