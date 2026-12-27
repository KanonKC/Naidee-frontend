"use client";

import { useMemo } from "react";
import { PinMap, type PinGroup, type PinMapProps } from "@/components/pin-map";
import { venueIconUrl } from "@/components/naidee/map-pin-icon";
import { primaryCategory } from "@/lib/categories";
import { EventSummary } from "@/lib/types";

function groupByVenue(events: EventSummary[]): PinGroup[] {
    const groups = new Map<string, PinGroup>();
    for (const event of events) {
        const venue = event.venue;
        if (!venue || venue.lat == null || venue.lng == null) continue;
        let group = groups.get(venue.id);
        if (!group) {
            group = {
                id: venue.id,
                lat: venue.lat,
                lng: venue.lng,
                markerIconUrl: venueIconUrl(venue.marker_icon),
                categories: [],
                items: []
            };
            groups.set(venue.id, group);
        }
        const category = primaryCategory(event.categories);
        group.items.push({ id: event.id, category, imageUrl: event.thumbnail_url });
        if (category && !group.categories.includes(category)) group.categories.push(category);
    }
    return Array.from(groups.values());
}

interface EventMapProps extends Omit<PinMapProps, "groups"> {
    events: EventSummary[];
}

/** One pin per venue. A group id is the venue's id, an item id the event's. */
export default function EventMap({ events, ...props }: EventMapProps) {
    const groups = useMemo(() => groupByVenue(events), [events]);
    return <PinMap groups={groups} {...props} />;
}
