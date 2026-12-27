export interface NearestStation {
    name: string;
    name_th: string | null;
    /** e.g. "BTS Sukhumvit Line", "MRT Blue Line" */
    line: string;
    walk_min: number;
}

export interface Venue {
    id: string;
    name: string;
    address_text: string | null;
    lat: number | null;
    lng: number | null;
    /** Sticker filename in public/venue-icons/ (e.g. "river-city.png"). null = default pin. */
    marker_icon: string | null;
    /** Closest rail station within ~30 min walk. Optional until core-api with transit data is deployed. */
    nearest_station?: NearestStation | null;
    /** A station is within the "near BTS/MRT" walking threshold (10 min). */
    near_transit?: boolean;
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

export interface VenueDetail extends Venue {
    /** Every station within the near threshold, closest first, one entry per line. Missing from an older core-api. */
    nearby_stations?: NearestStation[];
}

export interface EventDetail extends EventSummary {
    venue: VenueDetail | null;
    caption: string | null;
    permalink: string;
    media_url: string | null;
    thumbnail_url: string | null;
    source_username: string;
}
