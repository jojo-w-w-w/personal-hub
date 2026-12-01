import type { Metadata } from "next";

import { fetchPublicProfile, fetchPublicProjects } from "@/lib/data/server-queries";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { HomePage } from "@/modules/home/HomePage";

export const metadata: Metadata = {
  title: "主页与作品",
  description: "个人名片、最近在做的事与作品集。",
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

export default async function Page() {
  const [profile, projects] = await Promise.all([
    fetchPublicProfile().catch(() => null),
    fetchPublicProjects().catch(() => []),
  ]);

  return (
    <HomePage
      initialProfile={profile}
      initialProjects={projects}
      configured={isSupabaseConfigured}
    />
  );
}
