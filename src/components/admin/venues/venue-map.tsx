"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { createPinIcon } from "@/components/naidee/map-pin-icon";
import { haversineMeters, type LatLng } from "@/lib/geo";
import { pinOf, type AdminVenue } from "@/lib/admin/venues";

const BANGKOK_CENTER: LatLng = { lat: 13.7563, lng: 100.5018 };
/** Venues further than this from the pin are not drawn: they only add clutter. */
const CONTEXT_M = 2000;

const PIN_ICON = createPinIcon(null, false);

/** Six decimals is 0.1 m; the map itself reports many more. */
const rounded = ({ lat, lng }: LatLng): LatLng => ({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });

function ClickToPlace({ onMove }: { onMove: (pin: LatLng) => void }) {
    useMapEvents({ click: (event) => onMove(rounded(event.latlng)) });
    return null;
}

/** Follows the pin when it leaves the view, for example after coordinates were pasted. */
function KeepInView({ pin }: { pin: LatLng | null }) {
    const map = useMap();
    const hadPin = useRef(pin !== null);
    useEffect(() => {
        if (!pin) return;
        if (!hadPin.current) map.setView(pin, Math.max(map.getZoom(), 17));
        else if (!map.getBounds().contains(pin)) map.setView(pin);
        hadPin.current = true;
    }, [map, pin]);
    return null;
}

export default function VenueMap({ pin, radius, selfId, venues, onMove }: { pin: LatLng | null; /** null draws no circle. */ radius: number | null; selfId: string; venues: AdminVenue[]; onMove: (pin: LatLng) => void }) {
    const others = venues.flatMap((venue) => {
        const position = venue.id === selfId ? null : pinOf(venue);
        if (!position) return [];
        const distance = pin ? haversineMeters(pin, position) : null;
        return distance === null || distance <= CONTEXT_M ? [{ venue, position, inside: distance !== null && radius !== null && distance <= radius }] : [];
    });
    // Drawn last, so on top.
    others.sort((a, b) => Number(a.inside) - Number(b.inside));

    // Wide enough to show the whole circle in the sheet's map.
    const zoom = !pin ? 11 : radius === null ? 17 : radius > 1000 ? 13 : radius > 250 ? 15 : radius > 100 ? 16 : 17;

    return (
        <MapContainer center={pin ?? BANGKOK_CENTER} zoom={zoom} className="h-full w-full">
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {pin && radius !== null ? <Circle center={pin} radius={radius} interactive={false} pathOptions={{ color: "var(--naidee-orange-600)", weight: 2, fillOpacity: 0.12 }} /> : null}
            {others.map(({ venue, position, inside }) => (
                <CircleMarker
                    key={venue.id}
                    center={position}
                    radius={6}
                    bubblingMouseEvents={false}
                    pathOptions={{ color: "#fff", weight: 2, fillColor: inside ? "var(--naidee-orange-600)" : "#78716c", fillOpacity: 1 }}
                >
                    <Tooltip>{venue.name}</Tooltip>
                </CircleMarker>
            ))}
            {pin ? <Marker position={pin} icon={PIN_ICON} draggable eventHandlers={{ dragend: (event) => onMove(rounded(event.target.getLatLng())) }} /> : null}
            <ClickToPlace onMove={onMove} />
            <KeepInView pin={pin} />
        </MapContainer>
    );
}
