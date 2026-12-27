import { NextResponse } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8081";

/** Passes a request on to core-api's /api/food-places, or to one place of it. */
export async function proxyFoodPlaces(id?: string) {
    const path = id === undefined ? "" : `/${encodeURIComponent(id)}`;
    try {
        const res = await fetch(`${API_URL}/api/food-places${path}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        return NextResponse.json(body, { status: res.status });
    } catch (error) {
        console.error("food-places: core-api unreachable", error);
        return NextResponse.json({ message: "โหลดข้อมูลร้านไม่สำเร็จ" }, { status: 502 });
    }
}
