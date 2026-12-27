"use client";

import { useMemo } from "react";
import { PinMap, type PinGroup, type PinMapProps } from "@/components/pin-map";
import { venueIconUrl } from "@/components/naidee/map-pin-icon";
import { primaryCategory } from "@/lib/categories";
import { placeGroupId } from "@/lib/food/places";
import type { FoodPlace } from "@/lib/types";

function groupBySpot(places: FoodPlace[]): PinGroup[] {
    const groups = new Map<string, PinGroup>();
    for (const place of places) {
        const id = placeGroupId(place);
        let group = groups.get(id);
        if (!group) {
            const { lat, lng } = place.venue ?? place;
            group = { id, lat, lng, markerIconUrl: venueIconUrl(place.venue?.marker_icon), categories: [], items: [] };
            groups.set(id, group);
        }
        const category = primaryCategory(place.categories);
        group.items.push({ id: place.id, category, imageUrl: place.thumbnail_url });
        if (category && !group.categories.includes(category)) group.categories.push(category);
    }
    return Array.from(groups.values());
}

interface FoodMapProps extends Omit<PinMapProps, "groups"> {
    places: FoodPlace[];
}

/** One pin per spot. A group id comes from placeGroupId, an item id is the place's. */
export default function FoodMap({ places, ...props }: FoodMapProps) {
    const groups = useMemo(() => groupBySpot(places), [places]);
    return <PinMap groups={groups} {...props} />;
}
