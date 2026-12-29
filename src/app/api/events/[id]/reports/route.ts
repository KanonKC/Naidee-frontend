import { NextRequest, NextResponse } from "next/server";
import { clientAddress } from "@/lib/client-address";

const API_URL = process.env.API_URL ?? "http://localhost:8081";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const headers = new Headers({ "Content-Type": "application/json" });
    const client = clientAddress(request);
    if (client) headers.set("x-forwarded-for", client);
    const res = await fetch(`${API_URL}/api/events/${encodeURIComponent(id)}/reports`, { method: "POST", headers, body: await request.text(), cache: "no-store" });
    const body = await res.json().catch(() => null);
    return NextResponse.json(body, { status: res.status });
}
