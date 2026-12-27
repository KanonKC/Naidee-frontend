import type { LatLng } from "@/lib/geo";

/** A shop of the food map, one per branch. */
export interface AdminFoodPlace {
    id: string;
    name: string;
    name_th: string | null;
    branch: string | null;
    address_text: string | null;
    lat: number | null;
    lng: number | null;
    location_precision: "building" | "street" | "manual" | null;
    location_status: "pending" | "found" | "not_found" | "no_place" | "manual";
    /** What was searched for on OpenStreetMap. */
    place_queries: string[];
    /** null = the post does not say. */
    in_bangkok: boolean | null;
    categories: string[];
    price_min: number | null;
    price_max: number | null;
    price_text: string | null;
    is_hidden: boolean;
    edited_at: string | null;
    nearest_station: { name: string; name_th: string | null; walk_min: number } | null;
    post_count: number;
    latest_posted_at: string | null;
}

export interface AdminFoodPlaceDetail extends AdminFoodPlace {
    posts: { id: string; permalink: string; caption: string | null; posted_at: string }[];
}

export function foodPin(place: AdminFoodPlace): LatLng | null {
    return place.lat !== null && place.lng !== null ? { lat: place.lat, lng: place.lng } : null;
}

export const foodTitle = (place: AdminFoodPlace) => (place.branch ? `${place.name} (${place.branch})` : place.name);

/** Same rules as core-api's PUBLIC_FOOD_PLACE and FOOD_PLACE_TO_REVIEW. */
export const isOnMap = (place: AdminFoodPlace) => !place.is_hidden && place.in_bangkok === true && foodPin(place) !== null && place.post_count > 0;
export const needsPin = (place: AdminFoodPlace) =>
    !place.is_hidden && place.in_bangkok !== false && foodPin(place) === null && place.post_count > 0 && (place.location_status === "not_found" || place.location_status === "no_place");

export function matchesFoodPlace(place: AdminFoodPlace, query: string): boolean {
    const text = [place.id, place.name, place.name_th, place.branch, place.address_text].join(" ").toLowerCase();
    return query
        .toLowerCase()
        .split(/\s+/)
        .every((word) => text.includes(word));
}

export function mapsSearchUrl(place: AdminFoodPlace): string {
    const query = [place.name, place.branch ?? place.address_text, "กรุงเทพ"].filter(Boolean).join(" ");
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export interface FoodMergePair {
    target: AdminFoodPlace;
    source: AdminFoodPlace;
}

/** Keeps `preferred`, unless only the other one has a pin: the shop would leave the map with it. */
export function foodMergePair(preferred: AdminFoodPlace, other: AdminFoodPlace): FoodMergePair {
    return !foodPin(preferred) && foodPin(other) ? { target: other, source: preferred } : { target: preferred, source: other };
}
