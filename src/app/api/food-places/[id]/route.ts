import { NextRequest } from "next/server";
import { proxyFoodPlaces } from "@/lib/food/proxy";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return proxyFoodPlaces(id);
}
