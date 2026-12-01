import type { Metadata } from "next";

import { fetchMyWorkflows, fetchPublicWorkflows, getServerUser } from "@/lib/data/server-queries";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { WorkflowsPage } from "@/modules/workflows/WorkflowsPage";
import type { Workflow } from "@/lib/types";

export const metadata: Metadata = {
  title: "AI 工具箱",
  description: "提示词模板、模型评测、自动化脚本与工具配置，公开的可以一键复制。",
};

export const dynamic = "force-dynamic";

export default async function WorkflowsRoute() {
  const user = await getServerUser();

  let workflows: Workflow[] = [];
  if (user) {
    workflows = await fetchMyWorkflows(user.id).catch(() => []);
  } else {
    workflows = await fetchPublicWorkflows().catch(() => []);
  }

  return <WorkflowsPage initialWorkflows={workflows} configured={isSupabaseConfigured} />;
}
