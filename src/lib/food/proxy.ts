import { NextResponse } from "next/server";
import samplePlaces from "@/lib/food/sample-places.json";

const API_URL = process.env.API_URL ?? "http://localhost:8081";

/**
 * Local development and Vercel previews can show the page before core-api has the
 * endpoint. Production never does. Remove this and sample-places.json once core-api is live.
 */
const SAMPLE_ALLOWED = process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";

function sampleResponse(id?: string) {
    if (id === undefined) return NextResponse.json({ data: samplePlaces, sample: true });
    const place = samplePlaces.find((p) => p.id === id);
    return place
        ? NextResponse.json({ data: place, sample: true })
        : NextResponse.json({ message: "ไม่พบร้านนี้" }, { status: 404 });
}

/** Passes a request on to core-api's /api/food-places, or to one place of it. */
export async function proxyFoodPlaces(id?: string) {
    const path = id === undefined ? "" : `/${encodeURIComponent(id)}`;
    let res: Response;
    try {
        res = await fetch(`${API_URL}/api/food-places${path}`, { cache: "no-store" });
    } catch (error) {
        if (SAMPLE_ALLOWED) return sampleResponse(id);
        console.error("food-places: core-api unreachable", error);
        return NextResponse.json({ message: "โหลดข้อมูลร้านไม่สำเร็จ" }, { status: 502 });
    }
    const body = await res.json().catch(() => null);
    // Express answers an unknown route with an HTML 404, a missing place with a JSON one.
    if (res.status === 404 && body === null && SAMPLE_ALLOWED) return sampleResponse(id);
    return NextResponse.json(body, { status: res.status });
}
