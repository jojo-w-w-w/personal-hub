import type { Metadata } from "next";

import { fetchMyPosts, fetchPublicPosts, fetchRecentlyDoneTasks, getServerUser } from "@/lib/data/server-queries";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { KbPage } from "@/modules/kb/KbPage";
import type { Post, Task } from "@/lib/types";

export const metadata: Metadata = {
  title: "知识库与复盘",
  description: "公开文章与私有复盘：日复盘、周复盘 KPT、项目复盘，支持导出 Markdown 与 Word。",
};

export const dynamic = "force-dynamic";

export default async function KbRoute() {
  const user = await getServerUser();

  let posts: Post[] = [];
  let doneTasks: Task[] = [];

  if (user) {
    const [mine, done] = await Promise.all([
      fetchMyPosts(user.id).catch(() => []),
      fetchRecentlyDoneTasks(user.id, 7).catch(() => []),
    ]);
    posts = mine;
    doneTasks = done;
  } else {
    posts = await fetchPublicPosts().catch(() => []);
  }

  const articles = posts.filter((post) => post.kind === "article");
  const reviews = posts.filter((post) => post.kind === "review");

  return (
    <KbPage
      initialArticles={articles}
      initialReviews={reviews}
      doneTasks={doneTasks}
      configured={isSupabaseConfigured}
    />
  );
}
