import type { LatLng } from "@/lib/geo";

export interface NearestStation {
    name: string;
    name_th: string | null;
    /** e.g. "BTS Sukhumvit Line", "MRT Blue Line" */
    line: string;
    walk_min: number;
}

/** Where the closest rail stations are, for a venue or a food place. */
export interface TransitInfo {
    /** Closest rail station within ~30 min walk. Optional until core-api with transit data is deployed. */
    nearest_station?: NearestStation | null;
    /** A station is within the "near BTS/MRT" walking threshold (10 min). */
    near_transit?: boolean;
}

export interface TransitDetail extends TransitInfo {
    /** Every station within the near threshold, closest first, one entry per line. Missing from an older core-api. */
    nearby_stations?: NearestStation[];
}

export interface Venue extends TransitInfo {
    id: string;
    name: string;
    address_text: string | null;
    lat: number | null;
    lng: number | null;
    /** Sticker filename in public/venue-icons/ (e.g. "river-city.png"). null = default pin. */
    marker_icon: string | null;
}

/** Display settings an admin can change, from core-api's public /api/map-config. */
export interface MapConfig {
    /** Height of a venue's own icon. */
    venue_icon_size_px: number;
    /** Admin switch DAY_TRIP_ENABLED. Missing from an older core-api. */
    day_trip_enabled?: boolean;
}

export interface EventSummary {
    id: string;
    title: string | null;
    start_at: string | null;
    end_at: string | null;
    start_time_known: boolean;
    end_time_known: boolean;
    price_text: string | null;
    categories: string[];
    tags: string[];
    registration_url: string | null;
    venue: Venue | null;
    thumbnail_url: string | null;
}

export type VenueDetail = Venue & TransitDetail;

export interface EventDetail extends EventSummary {
    venue: VenueDetail | null;
    caption: string | null;
    permalink: string;
    media_url: string | null;
    thumbnail_url: string | null;
    source_username: string;
}

/** A restaurant or dessert shop on /food. Each branch is a place of its own. */
export interface FoodPlace extends TransitInfo {
    id: string;
    name: string;
    branch: string | null;
    address_text: string | null;
    lat: number;
    lng: number;
    /** "street" is only near the shop. "manual" was placed by an admin. */
    location_precision: "building" | "street" | "manual";
    categories: string[];
    /** The venue with a sticker that the shop is inside. Missing from an older core-api. */
    venue?: (Pick<Venue, "id" | "name" | "marker_icon"> & LatLng) | null;
    price_text?: string | null;
    price_min: number | null;
    price_max: number | null;
    /** From the newest post. */
    thumbnail_url: string | null;
    post_count: number;
    latest_posted_at: string | null;
}

export interface FoodPost {
    id: string;
    permalink: string;
    caption: string | null;
    posted_at: string | null;
    thumbnail_url: string | null;
}

export interface FoodPlaceDetail extends FoodPlace, TransitDetail {
    /** Newest first. */
    posts: FoodPost[];
    source_username: string;
}
