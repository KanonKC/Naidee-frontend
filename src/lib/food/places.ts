import type { FoodPlace } from "@/lib/types";
import { stationName } from "@/lib/transit";

/**
 * The pin a shop is under. Shops in a venue with a sticker share the sticker, and
 * other shops in one mall have the same coordinates.
 */
export function placeGroupId(place: FoodPlace): string {
    if (place.venue) return `venue-${place.venue.id}`;
    return `${place.lat.toFixed(5)},${place.lng.toFixed(5)}`;
}

/** The mall or branch that all of these places are at, or null when they have none in common. */
export function sharedPlaceName(places: FoodPlace[]): string | null {
    const branch = places[0]?.branch;
    if (branch && places.every((p) => p.branch === branch)) return branch;
    return places[0]?.venue?.name ?? null;
}

/** Everything the search box looks in, in lower case. */
export function searchText(place: FoodPlace): string {
    const station = place.nearest_station;
    return [place.name, place.branch, place.address_text, station && stationName(station), station?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
}

export function priceLabel(place: FoodPlace): string | null {
    if (place.price_text) return place.price_text;
    const { price_min: min, price_max: max } = place;
    if (min != null && max != null && min !== max) return `${min} - ${max} บาท`;
    const price = min ?? max;
    return price != null ? `${price} บาท` : null;
}

const OLD_POST_MS = 365 * 24 * 60 * 60 * 1000;

/** The newest post is over a year old, so the shop may have moved or closed. */
export function isOldPost(postedAt: string | null, now: Date): boolean {
    return postedAt != null && now.getTime() - new Date(postedAt).getTime() > OLD_POST_MS;
}
