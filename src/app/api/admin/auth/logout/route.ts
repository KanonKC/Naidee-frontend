import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/admin/session";
import { sameOrigin } from "@/lib/admin/origin";

export async function POST(request: NextRequest) {
    if (!sameOrigin(request)) {
        return NextResponse.json({ message: "Cross-site request refused" }, { status: 403 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
    return response;
}
