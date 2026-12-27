import { proxyFoodPlaces } from "@/lib/food/proxy";

export async function GET() {
    return proxyFoodPlaces();
}
