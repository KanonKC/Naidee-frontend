import { EventDetail, EventSummary, FoodPlace, FoodPlaceDetail, MapConfig } from "@/lib/types";

export interface EventFilters {
    from?: string;
    to?: string;
    categories?: string[];
    nearTransit?: boolean;
}

async function apiFetch<T>(path: string): Promise<T> {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? `Request failed with status ${res.status}`);
    }
    const body = await res.json();
    return body.data as T;
}

export function listEvents(filters: EventFilters): Promise<EventSummary[]> {
    const params = new URLSearchParams();
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.categories && filters.categories.length > 0) params.set("categories", filters.categories.join(","));
    if (filters.nearTransit) params.set("near_transit", "true");
    const query = params.toString();
    return apiFetch<EventSummary[]>(`/api/events${query ? `?${query}` : ""}`);
}

export function getEvent(id: string): Promise<EventDetail> {
    return apiFetch<EventDetail>(`/api/events/${id}`);
}

export function getMapConfig(): Promise<MapConfig> {
    return apiFetch<MapConfig>("/api/map-config");
}

export function listFoodPlaces(): Promise<FoodPlace[]> {
    return apiFetch<FoodPlace[]>("/api/food-places");
}

export function getFoodPlace(id: string): Promise<FoodPlaceDetail> {
    return apiFetch<FoodPlaceDetail>(`/api/food-places/${encodeURIComponent(id)}`);
}
