import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";
import { sameOrigin } from "@/lib/admin/origin";

/**
 * The admin pages' only way to core-api. Checks the session, then forwards to
 * core-api /api/admin/* with the admin API key (which never reaches the
 * browser) and the signed-in email as x-admin-actor.
 */
const API_URL = process.env.API_URL ?? "http://localhost:8081";

// Only these core-api admin paths are reachable from the browser.
const ALLOWED = [
    /^pipeline\/(ingestion|filter|processing|transit|walking|food|all)\/run$/,
    /^pipeline\/summary$/,
    /^runs$/,
    /^runs\/(ingestion|filter|processing|transit|walking|food)\/\d+$/,
    /^runs\/(filter|processing|food)\/\d+\/llm-calls$/,
    /^posts\/\d+$/,
    /^event-reports$/,
    /^event-reports\/summary$/,
    /^events\/\d+$/,
    /^events\/\d+\/reports\/dismiss$/,
    /^venues$/,
    /^venues\/merge$/,
    /^venues\/\d+\/aliases\/\d+$/,
    /^food-places$/,
    /^food-places\/merge$/,
    /^food-places\/\d+$/,
    /^ig-sources$/,
    /^ig-sources\/\d+$/,
    /^ig-sources\/\d+\/refresh-profile$/,
    /^ig-token\/exchange$/,
    /^prompts\/[0-9a-f]{8,64}$/,
    /^configs$/,
    /^configs\/audit$/,
    /^configs\/[A-Z_]{2,64}$/,
    /^configs\/[A-Z_]{2,64}\/test$/,
    /^configs\/[A-Z_]{2,64}\/reveal$/
];

async function forward(request: NextRequest, ctx: RouteContext<"/api/admin/[...path]">) {
    const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
        return NextResponse.json({ message: "Not signed in" }, { status: 401 });
    }
    if (request.method !== "GET" && !sameOrigin(request)) {
        return NextResponse.json({ message: "Cross-site request refused" }, { status: 403 });
    }

    const { path } = await ctx.params;
    const joined = path.join("/");
    if (!ALLOWED.some((pattern) => pattern.test(joined))) {
        return NextResponse.json({ message: "Not found" }, { status: 404 });
    }

    const apiKey = process.env.CORE_ADMIN_API_KEY;
    if (!apiKey) {
        return NextResponse.json({ message: "CORE_ADMIN_API_KEY is not set on the website server" }, { status: 500 });
    }

    const headers: Record<string, string> = { "x-api-key": apiKey, "x-admin-actor": session.email };
    let body: string | undefined;
    if (request.method !== "GET" && request.method !== "DELETE") {
        body = await request.text();
        headers["content-type"] = "application/json";
    }

    let res: Response;
    try {
        res = await fetch(`${API_URL}/api/admin/${joined}${request.nextUrl.search}`, {
            method: request.method,
            headers,
            body,
            cache: "no-store",
            signal: AbortSignal.timeout(30_000)
        });
    } catch {
        return NextResponse.json({ message: "core-api is unreachable" }, { status: 502 });
    }

    const payload = await res.json().catch(() => null);
    // Some answers carry a revealed secret: nothing may keep a copy.
    return NextResponse.json(payload, { status: res.status, headers: { "Cache-Control": "no-store" } });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
