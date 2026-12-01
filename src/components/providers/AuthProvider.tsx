"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ensureProfile, getMyProfile } from "@/lib/data/profile";
import type { Profile } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  ready: boolean;
  configured: boolean;
  authError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(() => !isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfile = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setProfile(null);
      return;
    }
    try {
      let row = await getMyProfile();
      if (!row) row = await ensureProfile(nextUser);
      setProfile(row);
      setAuthError(null);
    } catch (error) {
      console.warn("[auth] 读取 profile 失败", error);
      setAuthError(error instanceof Error ? error.message : "读取个人资料失败");
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let alive = true;

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      const session: Session | null = data.session;
      setUser(session?.user ?? null);
      await loadProfile(session?.user ?? null);
      if (alive) setReady(true);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      void loadProfile(session?.user ?? null);
      if (event === "SIGNED_OUT") setProfile(null);
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(user);
  }, [loadProfile, user]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      ready,
      configured: isSupabaseConfigured,
      authError,
      refreshProfile,
      signOut,
    }),
    [user, profile, ready, authError, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth 必须在 <AuthProvider> 内使用");
  return ctx;
}

/** 便捷：当前登录用户 id（未登录为 null） */
export function useUserId(): string | null {
  return useAuth().user?.id ?? null;
}
