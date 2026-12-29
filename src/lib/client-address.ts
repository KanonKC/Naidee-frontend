import type { NextRequest } from "next/server";

/** The browser's address, for core-api's per-caller rate limits: without it they would count this server. */
export function clientAddress(request: NextRequest): string | null {
    return request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}
