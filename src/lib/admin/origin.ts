import type { NextRequest } from "next/server";

/**
 * CSRF guard for state-changing admin requests: the browser always sends
 * Origin on cross-site POST/PUT/DELETE, so it must be our own. The session
 * cookie is SameSite=Lax as a second layer.
 */
export function sameOrigin(request: NextRequest): boolean {
    const origin = request.headers.get("origin");
    if (!origin) return false;
    const allowed = new Set([request.nextUrl.origin]);
    if (process.env.APP_URL) allowed.add(process.env.APP_URL.replace(/\/+$/, ""));
    return allowed.has(origin);
}
