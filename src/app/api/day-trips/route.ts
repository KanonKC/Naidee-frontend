import { NextRequest } from "next/server";
import { forwardDayTrip } from "./proxy";

export async function POST(request: NextRequest) {
    return forwardDayTrip(request, "");
}
