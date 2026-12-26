import { NextRequest, NextResponse } from "next/server";
import { forwardDayTrip } from "../proxy";

type Context = { params: Promise<{ path: string[] }> };

/** Only the paths core-api serves under /api/day-trips, so this is not an open proxy. */
const ALLOWED = [/^plan$/, /^alternatives$/, /^substitutes\/\d{1,19}$/, /^[A-Za-z0-9_-]{8,64}$/];

async function handle(request: NextRequest, { params }: Context) {
    const path = (await params).path.join("/");
    if (!ALLOWED.some((re) => re.test(path))) return NextResponse.json({ message: "Not Found" }, { status: 404 });
    return forwardDayTrip(request, `/${path}`);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
