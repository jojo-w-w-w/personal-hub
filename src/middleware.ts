import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * 需要登录才能访问的路径前缀。
 * 「主页与作品 /」「知识库公开文章 /kb」「工具箱 /workflows」对外可读，
 * 私有复盘通过页面内的登录态切换隐藏。
 */
const PROTECTED_PREFIXES = ["/dashboard"];

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(loginUrl);
    // 保留刷新后的会话 cookie，避免登录态被吞掉
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie.name, cookie.value);
    }
    return redirect;
  }

  if (pathname === "/login" && user) {
    const nextParam = request.nextUrl.searchParams.get("next");
    const target = request.nextUrl.clone();
    target.pathname = nextParam && nextParam.startsWith("/") ? nextParam : "/dashboard";
    target.search = "";
    const redirect = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie.name, cookie.value);
    }
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * 跳过静态资源、图标、PWA 文件与对外 webhook，其余全部经过（刷新登录态）。
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|sw.js|api/ingest|api/extract|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
