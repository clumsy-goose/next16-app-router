import { getSessionCookie } from "better-auth/cookies";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./lib/i18n/routing";

const handleI18nRouting = createMiddleware(routing);

function isAction(request: NextRequest): boolean {
  return request.method === "POST" && request.headers.has("Next-Action");
}

function redirect(url: URL, request: NextRequest): NextResponse {
  if (isAction(request)) {
    const res = new NextResponse();
    res.headers.set("x-action-redirect", url.toString());
    return res;
  }
  return NextResponse.redirect(url);
}

const PROTECTED_ROUTES = ["/dashboard", "/tickets"];
const AUTH_ROUTES = ["/sign-in", "/sign-up"];
const COMMISSION_ROUTE = "/commission";

function pathMatches(path: string, route: string): boolean {
  if (path === route || path.startsWith(`${route}/`)) return true;
  for (const locale of routing.locales) {
    const prefixed = `/${locale}${route}`;
    if (path === prefixed || path.startsWith(`${prefixed}/`)) return true;
  }
  return false;
}

function pathMatchesAny(path: string, routes: string[]): boolean {
  return routes.some((r) => pathMatches(path, r));
}

/**
 * Proxy 只做 i18n + 登录 cookie 存在检查。
 * /admin 由 matcher 排除，真正鉴权在 app/admin layouts。
 */
export default async function proxy(request: NextRequest) {
  const res = await runProxy(request);
  return attachEnvDiag(res);
}

async function runProxy(request: NextRequest): Promise<NextResponse> {
  const res = handleI18nRouting(request);
  if ([301, 302, 307, 308].includes(res.status)) {
    return res;
  }

  const { pathname } = request.nextUrl;
  const hasSession = getSessionCookie(request) !== null;

  if (pathMatchesAny(pathname, PROTECTED_ROUTES) && !hasSession) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("redirect", pathname);
    return redirect(signIn, request);
  }

  if (pathMatchesAny(pathname, AUTH_ROUTES) && hasSession) {
    const redirectParam = request.nextUrl.searchParams.get("redirect");
    return redirect(new URL(redirectParam || "/", request.url), request);
  }

  if (
    pathMatches(pathname, COMMISSION_ROUTE) &&
    !pathMatches(pathname, `${COMMISSION_ROUTE}/notice`) &&
    !hasSession
  ) {
    return redirect(
      new URL(`${COMMISSION_ROUTE}/notice`, request.url),
      request,
    );
  }

  return res;
}

/**
 * TEMP DIAG — 探测 process.env 在 EdgeOne edge middleware 里的可用性。
 * 拿到结论后请**整段删除**，不要留在生产 middleware 里（响应头会把 env 值暴露给公网）。
 *
 * 判读：
 *   x-diag-has-process / x-diag-has-env → process 对象本身是否存在
 *   x-diag-static-public               → NEXT_PUBLIC_* 静态字面量（构建期内联）
 *   x-diag-static-server               → 非 NEXT_PUBLIC_ 变量的静态字面量（构建期内联）
 *   x-diag-dynamic                      → 动态 key 访问，考察运行时 env 是否是"活对象"
 *   x-diag-runtime                      → 只在 EdgeOne 后台配置的变量（运行时注入）
 */
function attachEnvDiag(res: NextResponse): NextResponse {
  try {
    const staticPublic = process.env.NEXT_PUBLIC_BUILD_TIME_VAR ?? "MISS";
    const staticServer = process.env.PROXY_TEST_BUILD_VAR ?? "MISS";
    const runtimeOnly = process.env.PROXY_TEST_RUNTIME_VAR ?? "MISS";
    const dynamicKey = "NEXT_PUBLIC_BUILD_TIME_VAR";
    const dynamicRead =
      (process.env as Record<string, string | undefined>)[dynamicKey] ??
      "MISS";
    const hasProcess = typeof process !== "undefined" ? "yes" : "no";
    const hasEnv =
      typeof process !== "undefined" && typeof process.env !== "undefined"
        ? "yes"
        : "no";

    res.headers.set("x-diag-has-process", hasProcess);
    res.headers.set("x-diag-has-env", hasEnv);
    res.headers.set("x-diag-static-public", staticPublic);
    res.headers.set("x-diag-static-server", staticServer);
    res.headers.set("x-diag-dynamic", dynamicRead);
    res.headers.set("x-diag-runtime", runtimeOnly);
  } catch (e) {
    res.headers.set(
      "x-diag-error",
      (e as Error)?.message?.slice(0, 200) ?? "unknown",
    );
  }
  return res;
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|admin|.*\\..*).*)",
};
