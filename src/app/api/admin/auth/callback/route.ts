import { NextRequest, NextResponse } from "next/server";
import { exchangeCode } from "@/lib/admin/google";
import { createSessionToken, isAdminEmail, SESSION_COOKIE, sessionCookieOptions } from "@/lib/admin/session";

const FLOW_COOKIE = "naidee_admin_oauth";

function fail(request: NextRequest, reason: string) {
    const url = new URL("/admin/login", request.nextUrl.origin);
    url.searchParams.set("error", reason);
    const response = NextResponse.redirect(url);
    response.cookies.set(FLOW_COOKIE, "", { path: "/api/admin/auth", maxAge: 0 });
    return response;
}

export async function GET(request: NextRequest) {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const [expectedState, verifier] = (request.cookies.get(FLOW_COOKIE)?.value ?? "").split(".");

    if (!code || !state || !expectedState || !verifier || state !== expectedState) {
        return fail(request, "state");
    }

    let email: string;
    try {
        email = await exchangeCode(request.nextUrl.origin, code, verifier);
    } catch (error) {
        console.error("Admin sign-in failed", error);
        return fail(request, "google");
    }

    if (!isAdminEmail(email)) {
        console.warn("Admin sign-in refused for a non-admin account");
        return fail(request, "forbidden");
    }

    const response = NextResponse.redirect(new URL("/admin", request.nextUrl.origin));
    response.cookies.set(SESSION_COOKIE, await createSessionToken(email), sessionCookieOptions());
    response.cookies.set(FLOW_COOKIE, "", { path: "/api/admin/auth", maxAge: 0 });
    return response;
}
