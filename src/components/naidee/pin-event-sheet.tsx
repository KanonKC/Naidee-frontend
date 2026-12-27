"use client";

import { forwardRef } from "react";
import { EventSummary } from "@/lib/types";
import { EventDetailContent } from "@/components/event-detail-content";
import { PinSheet, type PinSheetHandle } from "@/components/naidee/pin-sheet";
import { formatEventDateDisplay } from "@/lib/date-filter";

interface PinEventSheetProps {
    venueId: string;
    venueName: string;
    events: EventSummary[];
    initialEventId?: string | null;
    distanceFor: (event: EventSummary) => string | null;
    /** Another event of the venue was picked. */
    onEventChange?: (eventId: string) => void;
    onCloseStart?: () => void;
    onClose: () => void;
    onTopChange?: (top: number) => void;
}

/** The sheet for a tapped venue on mobile. */
export const PinEventSheet = forwardRef<PinSheetHandle, PinEventSheetProps>(function PinEventSheet(
    { venueId, venueName, events, initialEventId, distanceFor, onEventChange, ...sheetProps },
    ref
) {
    const items = events.map((event) => ({
        id: event.id,
        title: event.title ?? "ไม่มีชื่อกิจกรรม",
        subtitle: formatEventDateDisplay(event.start_at, event.end_at, event.start_time_known, event.end_time_known),
        placeName: event.venue?.name ?? venueName,
        imageUrl: event.thumbnail_url
    }));

    return (
        <PinSheet
            ref={ref}
            groupId={venueId}
            label={venueName}
            items={items}
            initialItemId={initialEventId}
            onItemChange={onEventChange}
            renderDetail={(eventId, controls) => {
                const event = events.find((e) => e.id === eventId);
                return (
                    <EventDetailContent
                        eventId={eventId}
                        distance={event ? distanceFor(event) : null}
                        heroAspectRatio="16/9"
                        {...controls}
                    />
                );
            }}
            {...sheetProps}
        />
    );
});
