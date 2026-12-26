import { haversineMeters, type LatLng } from "@/lib/geo";

export interface AdminVenue {
    id: string;
    name: string;
    name_th: string | null;
    address_text: string | null;
    lat: number | null;
    lng: number | null;
    marker_icon: string | null;
    /** null = the default radius. */
    radius_m: number | null;
    event_count: number;
    /** Other names that resolve to this venue. detail_text: the name is a place inside it. */
    aliases: { id: string; name: string; detail_text: string | null }[];
}

export interface VenueList {
    default_radius_m: number;
    data: AdminVenue[];
}

/** The 409 body of a rename to a name another venue already has. */
export function nameTakenBy(body: unknown): string | null {
    const details = (body as { details?: { code?: string; venue?: { id?: string } } } | null)?.details;
    return details?.code === "venue_name_taken" ? details.venue?.id ?? null : null;
}

export const MAX_RADIUS_M = 5000;

export function pinOf(venue: AdminVenue): LatLng | null {
    return venue.lat !== null && venue.lng !== null ? { lat: venue.lat, lng: venue.lng } : null;
}

/** Greater Bangkok, roughly. A pin outside it is worth a look, not necessarily wrong. */
export function outsideBangkok(venue: AdminVenue): boolean {
    const pin = pinOf(venue);
    return pin !== null && !(pin.lat > 13.4 && pin.lat < 14.2 && pin.lng > 100.2 && pin.lng < 101);
}

/** Reads "13.7467, 100.5349", the format Google Maps copies. Empty text is no pin; undefined is unreadable. */
export function parsePin(text: string): LatLng | null | undefined {
    if (!text.trim()) return null;
    const match = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
    if (!match) return undefined;
    const [lat, lng] = [Number(match[1]), Number(match[2])];
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : undefined;
}

export const formatPin = (pin: LatLng | null) => (pin ? `${pin.lat}, ${pin.lng}` : "");

export interface NearbyVenue {
    venue: AdminVenue;
    distance: number;
}

/** The other venues within `radius` metres of the pin, nearest first. */
export function venuesWithin(venues: AdminVenue[], selfId: string, pin: LatLng, radius: number): NearbyVenue[] {
    return venues
        .flatMap((venue) => {
            const other = venue.id === selfId ? null : pinOf(venue);
            return other ? [{ venue, distance: haversineMeters(pin, other) }] : [];
        })
        .filter(({ distance }) => distance <= radius)
        .sort((a, b) => a.distance - b.distance);
}

export function matchesVenue(venue: AdminVenue, query: string): boolean {
    const text = [venue.id, venue.name, venue.name_th, venue.address_text, ...venue.aliases.map((alias) => alias.name)].join(" ").toLowerCase();
    return query
        .toLowerCase()
        .split(/\s+/)
        .every((word) => text.includes(word));
}

export interface MergePair {
    target: AdminVenue;
    source: AdminVenue;
}

/** Keeps `preferred`, unless only the other one has a pin: the events would leave the map with it. */
export function mergePair(preferred: AdminVenue, other: AdminVenue): MergePair {
    return !pinOf(preferred) && pinOf(other) ? { target: other, source: preferred } : { target: preferred, source: other };
}
