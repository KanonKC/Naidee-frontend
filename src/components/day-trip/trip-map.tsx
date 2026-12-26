"use client";

import { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { EventSummary } from "@/lib/types";
import { createPinIcon } from "@/components/naidee/map-pin-icon";
import { RailLayer } from "@/components/naidee/rail-layer";
import { primaryCategory } from "@/lib/categories";
import type { TripPoint } from "@/lib/day-trip";

const BANGKOK_CENTER: [number, number] = [13.7563, 100.5018];

function badgeIcon(text: string, background: string): L.DivIcon {
    const size = text.length > 2 ? 38 : 30;
    return L.divIcon({
        className: "",
        html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${background};color:#fff;border:3px solid #fff;box-shadow:var(--shadow-pin);display:flex;align-items:center;justify-content:center;font:700 ${text.length > 2 ? 11 : 13}px/1 system-ui,sans-serif">${text}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
    });
}

interface VenuePin {
    venueId: string;
    lat: number;
    lng: number;
    category: string | null;
}

function venuePins(events: EventSummary[]): VenuePin[] {
    const pins = new Map<string, VenuePin>();
    for (const e of events) {
        const v = e.venue;
        if (!v || v.lat == null || v.lng == null || pins.has(v.id)) continue;
        pins.set(v.id, { venueId: v.id, lat: v.lat, lng: v.lng, category: primaryCategory(e.categories) });
    }
    return [...pins.values()];
}

function ClickToPick({ active, onPick }: { active: boolean; onPick: (p: TripPoint) => void }) {
    const map = useMap();
    useEffect(() => {
        map.getContainer().style.cursor = active ? "crosshair" : "";
    }, [active, map]);
    useMapEvents({
        click: (e) => {
            if (active) onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
        }
    });
    return null;
}

function FitTo({ points, fitKey }: { points: [number, number][]; fitKey: string }) {
    const map = useMap();
    useEffect(() => {
        if (points.length === 0) return;
        if (points.length === 1) map.setView(points[0], 15);
        else map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fitKey]);
    return null;
}

export interface TripMapProps {
    /** Events on the trip day, shown as pins to pick from. */
    events: EventSummary[];
    /** Stops in visiting order: numbered pins and the route line. */
    route: { lat: number; lng: number }[];
    start: TripPoint | null;
    end: TripPoint | null;
    selectedVenueIds: Set<string>;
    picking: boolean;
    onPick: (p: TripPoint) => void;
    onSelectVenue: (venueId: string) => void;
    /** Changes when the map should zoom to the trip. */
    fitKey: string;
}

export default function TripMap({ events, route, start, end, selectedVenueIds, picking, onPick, onSelectVenue, fitKey }: TripMapProps) {
    const pins = venuePins(events);
    const line: [number, number][] = [
        ...(start ? [[start.lat, start.lng] as [number, number]] : []),
        ...route.map((p) => [p.lat, p.lng] as [number, number]),
        ...(end ? [[end.lat, end.lng] as [number, number]] : start && route.length > 0 ? [[start.lat, start.lng] as [number, number]] : [])
    ];
    const fitPoints: [number, number][] = line.length > 0 ? line : pins.map((p) => [p.lat, p.lng]);

    return (
        <MapContainer center={BANGKOK_CENTER} zoom={13} scrollWheelZoom zoomControl={false} className="h-full w-full">
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <RailLayer />
            {route.length === 0 &&
                pins.map((p) => (
                    <Marker
                        key={p.venueId}
                        position={[p.lat, p.lng]}
                        icon={createPinIcon(p.category, selectedVenueIds.has(p.venueId))}
                        eventHandlers={{ click: () => onSelectVenue(p.venueId) }}
                    />
                ))}
            {line.length > 1 && (
                <Polyline positions={line} pathOptions={{ color: "#E8590C", weight: 4, opacity: 0.8, dashArray: "6 8" }} />
            )}
            {route.map((p, i) => (
                <Marker key={`stop-${i}`} position={[p.lat, p.lng]} icon={badgeIcon(String(i + 1), "var(--primary)")} zIndexOffset={500} />
            ))}
            {start && <Marker position={[start.lat, start.lng]} icon={badgeIcon("เริ่ม", "#16A34A")} zIndexOffset={600} />}
            {end && <Marker position={[end.lat, end.lng]} icon={badgeIcon("จบ", "#1C1917")} zIndexOffset={600} />}
            <ClickToPick active={picking} onPick={onPick} />
            <FitTo points={fitPoints} fitKey={fitKey} />
        </MapContainer>
    );
}
