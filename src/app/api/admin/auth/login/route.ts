import { NextRequest, NextResponse } from "next/server";
import { authorizationUrl, pkceChallenge, randomToken } from "@/lib/admin/google";

const FLOW_COOKIE = "naidee_admin_oauth";

export async function GET(request: NextRequest) {
    const state = randomToken();
    const verifier = randomToken();
    const url = authorizationUrl(request.nextUrl.origin, state, await pkceChallenge(verifier));

    const response = NextResponse.redirect(url);
    // Short-lived, only for the round trip to Google and back.
    response.cookies.set(FLOW_COOKIE, `${state}.${verifier}`, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/admin/auth",
        maxAge: 600
    });
    return response;
}
