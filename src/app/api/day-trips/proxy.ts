import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8081";

/**
 * Passes a Day Trip call on to core-api with the browser's address, so
 * core-api's per-caller rate limit counts people, not this server.
 */
export async function forwardDayTrip(request: NextRequest, path: string): Promise<NextResponse> {
    const headers = new Headers({ "Content-Type": "application/json" });
    const client =
        request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    if (client) headers.set("x-forwarded-for", client);
    const editToken = request.headers.get("x-edit-token");
    if (editToken) headers.set("x-edit-token", editToken);

    const hasBody = request.method === "POST" || request.method === "PUT";
    const res = await fetch(`${API_URL}/api/day-trips${path}${request.nextUrl.search}`, {
        method: request.method,
        headers,
        body: hasBody ? await request.text() : undefined,
        cache: "no-store"
    });
    if (res.status === 204) return new NextResponse(null, { status: 204 });
    const body = await res.json().catch(() => null);
    const response = NextResponse.json(body, { status: res.status });
    const retryAfter = res.headers.get("retry-after");
    if (retryAfter) response.headers.set("Retry-After", retryAfter);
    return response;
}
