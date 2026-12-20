import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";

/**
 * First gate for the admin area: send anyone without a valid admin session to
 * the sign-in page. Every admin API route checks the session again on its own,
 * so this is a convenience, not the only lock.
 */
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    if (pathname === "/admin/login") return NextResponse.next();

    const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value).catch(() => null);
    if (session) {
        const response = NextResponse.next();
        response.headers.set("X-Robots-Tag", "noindex, nofollow");
        return response;
    }
    return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
    matcher: ["/admin/:path*"]
};
