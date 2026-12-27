"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { LocateIcon, Loader2Icon } from "lucide-react";
import { getMapConfig } from "@/lib/api";
import {
    createClusterIcon,
    createEventPinIcon,
    createMultiEventPinIcon,
    createPhotoPinIcon,
    createUserLocationIcon,
    createVenueIcon,
    DEFAULT_VENUE_ICON_SIZE,
    PHOTO_PIN_CLOSE_MS,
    setPhotoPinClosing,
    setPhotoPinEvent,
    venueIconSize
} from "@/components/naidee/map-pin-icon";
import { DonateButton } from "@/components/naidee/donate-button";
import { RAIL_VISIBLE_BY_DEFAULT, RailLayer, RailToggle } from "@/components/naidee/rail-layer";
import type { LatLng } from "@/lib/geo";
import { smallPostImage } from "@/lib/post-image";

const BANGKOK_CENTER: [number, number] = [13.7563, 100.5018];

/** Something shown at a pin: an event or a food place. */
export interface PinItem {
    id: string;
    category: string | null;
    imageUrl: string | null;
}

/** One pin. Several items at the same spot share it. */
export interface PinGroup {
    id: string;
    lat: number;
    lng: number;
    /** Resolved sticker URL, or null to use the default pin. */
    markerIconUrl: string | null;
    /** The items' categories, each once. */
    categories: string[];
    items: PinItem[];
}

/** Pins closer together than this on screen are grouped. */
const CLUSTER_RADIUS_PX = 50;

/** Extra Leaflet marker options, read back when a cluster adds up its pins. */
interface GroupMarkerOptions extends L.MarkerOptions {
    itemCount: number;
    itemCategories: string[];
}

function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
    let count = 0;
    const categories = new Set<string>();
    for (const marker of cluster.getAllChildMarkers()) {
        const options = marker.options as GroupMarkerOptions;
        count += options.itemCount;
        options.itemCategories.forEach((category) => categories.add(category));
    }
    return createClusterIcon(count, [...categories]);
}

function groupMarkerIcon(group: PinGroup, selected: boolean, iconSize: number): L.DivIcon {
    const count = group.items.length;
    if (group.markerIconUrl) return createVenueIcon(group.markerIconUrl, group.categories, selected, count, iconSize);
    const smallImage = count === 1 ? smallPostImage(group.items[0].imageUrl, 96) : null;
    if (selected) return createPhotoPinIcon(group.categories, count, smallImage);
    return count > 1 ? createMultiEventPinIcon(count, group.categories) : createEventPinIcon(group.items[0].category, smallImage);
}

function GroupMarker({
    group,
    selected,
    closing,
    selectedItemId,
    iconSize,
    onSelect,
    onClosed
}: {
    group: PinGroup;
    selected: boolean;
    /** Was selected until now, and is shrinking back to its normal pin. */
    closing: boolean;
    /** The item whose image and colour the selected pin shows. Falls back to the first. */
    selectedItemId?: string | null;
    iconSize: number;
    onSelect?: (groupId: string) => void;
    onClosed: (groupId: string) => void;
}) {
    const markerRef = useRef<L.Marker>(null);
    // A new icon replaces the marker's HTML, which would replay the selected pin's animation.
    // A closing pin therefore keeps its icon until it has shrunk.
    const expanded = selected || (closing && !group.markerIconUrl);
    const icon = useMemo(() => groupMarkerIcon(group, expanded, iconSize), [group, expanded, iconSize]);
    const options = { itemCount: group.items.length, itemCategories: group.categories };
    const { imageUrl, category } = group.items.find((item) => item.id === selectedItemId) ?? group.items[0];

    useEffect(() => {
        const element = markerRef.current?.getElement();
        if (!selected || !element) return;
        setPhotoPinEvent(element, { category, imageUrl: smallPostImage(imageUrl, 256), fallbackImageUrl: imageUrl });
    }, [selected, category, imageUrl, icon]);

    useEffect(() => {
        const element = markerRef.current?.getElement();
        if (element) setPhotoPinClosing(element, closing);
    }, [closing, icon]);

    useEffect(() => {
        if (!closing) return;
        const timer = window.setTimeout(() => onClosed(group.id), PHOTO_PIN_CLOSE_MS);
        return () => {
            window.clearTimeout(timer);
            // Also when a filter removes the pin midway, so it does not come back still closing.
            onClosed(group.id);
        };
    }, [closing, group.id, onClosed]);

    return (
        <Marker
            ref={markerRef}
            position={[group.lat, group.lng]}
            icon={icon}
            zIndexOffset={selected ? 1000 : expanded ? 900 : 0}
            eventHandlers={{ click: () => onSelect?.(group.id) }}
            {...options}
        />
    );
}

function LocateControl({
    userLocation,
    onLocated,
    bottomOffset,
    autoLocate
}: {
    userLocation: LatLng | null;
    onLocated: (loc: LatLng) => void;
    bottomOffset?: string;
    autoLocate?: boolean;
}) {
    const map = useMap();
    const [locating, setLocating] = useState(false);
    const [mounted, setMounted] = useState(false);
    const autoTriggered = useRef(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    function handleClick() {
        if (!navigator.geolocation) return;
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                onLocated(loc);
                map.flyTo([loc.lat, loc.lng], 15, { duration: 0.8 });
                setLocating(false);
            },
            () => setLocating(false),
            { enableHighAccuracy: true, timeout: 8000 }
        );
    }

    useEffect(() => {
        if (!autoLocate || autoTriggered.current) return;
        autoTriggered.current = true;
        handleClick();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autoLocate]);

    return (
        <>
            {userLocation && (
                <Marker position={[userLocation.lat, userLocation.lng]} icon={createUserLocationIcon()} />
            )}
            {mounted &&
                createPortal(
                    <button
                        type="button"
                        onClick={handleClick}
                        aria-label="ตำแหน่งของฉัน"
                        disabled={locating}
                        className="fixed right-3 z-50 lg:right-[432px]"
                        style={{
                            bottom: bottomOffset ?? "1rem",
                            width: 48,
                            height: 48,
                            borderRadius: "50%",
                            border: "none",
                            // Solid, not translucent + backdrop-blur: blur-over-map compositing is
                            // unreliable across browsers and can render this control near-invisible.
                            background: "#fff",
                            boxShadow: "var(--shadow-float)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--naidee-stone-800)",
                            cursor: locating ? "default" : "pointer",
                            opacity: locating ? 0.7 : 1,
                            transition:
                                "bottom 280ms cubic-bezier(0.32,0.72,0,1), opacity 180ms ease-out"
                        }}
                    >
                        <span
                            className="relative flex items-center justify-center"
                            style={{ width: 22, height: 22 }}
                        >
                            <LocateIcon
                                className="absolute size-5.5"
                                style={{
                                    opacity: locating ? 0 : 1,
                                    transform: locating ? "scale(0.7)" : "scale(1)",
                                    transition: "opacity 180ms ease-out, transform 180ms ease-out"
                                }}
                            />
                            <Loader2Icon
                                className="absolute size-5.5 animate-spin"
                                style={{
                                    opacity: locating ? 1 : 0,
                                    transform: locating ? "scale(1)" : "scale(0.7)",
                                    transition: "opacity 180ms ease-out, transform 180ms ease-out"
                                }}
                            />
                        </span>
                    </button>,
                    document.body
                )}
        </>
    );
}

function MapClickHandler({ onMapClick }: { onMapClick?: () => void }) {
    useMapEvents({
        click: () => onMapClick?.()
    });
    return null;
}

function FitBounds({ groups }: { groups: PinGroup[] }) {
    const map = useMap();
    const key = groups
        .map((g) => g.id)
        .sort()
        .join(",");

    useEffect(() => {
        if (groups.length === 0) return;
        const bounds = L.latLngBounds(groups.map((g) => [g.lat, g.lng]));
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    return null;
}

const CHIPS_BOTTOM_PX = 180;
const SHEET_TOP_FRACTION = 0.5;
// Where the pin lands in the gap between the filter bar and the sheet: 0 = right at the filter bar, 1 = right at the sheet edge.
const PIN_VERTICAL_BIAS = 0.15;

function PanToSelection({ groups, selectedGroupId }: { groups: PinGroup[]; selectedGroupId?: string | null }) {
    const map = useMap();

    useEffect(() => {
        if (!selectedGroupId) return;
        if (window.innerWidth >= 1024) return;
        const group = groups.find((g) => g.id === selectedGroupId);
        if (!group) return;

        const size = map.getSize();
        const sheetTop = size.y * SHEET_TOP_FRACTION;
        const targetY = CHIPS_BOTTOM_PX + (sheetTop - CHIPS_BOTTOM_PX) * PIN_VERTICAL_BIAS;
        const currentPoint = map.latLngToContainerPoint([group.lat, group.lng]);
        const desiredPoint = L.point(size.x / 2, targetY);
        const offset = currentPoint.subtract(desiredPoint);
        map.panBy(offset, { animate: true, duration: 0.4 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedGroupId]);

    return null;
}

export interface PinMapProps {
    groups: PinGroup[];
    selectedGroupId?: string | null;
    /** The open item of the selected pin. Its image is shown in the pin. */
    selectedItemId?: string | null;
    onSelectGroup?: (groupId: string) => void;
    onMapClick?: () => void;
    userLocation: LatLng | null;
    onLocated: (loc: LatLng) => void;
    locateBottomOffset?: string;
    autoLocate?: boolean;
}

export function PinMap({ groups, selectedGroupId, selectedItemId, onSelectGroup, onMapClick, userLocation, onLocated, locateBottomOffset, autoLocate }: PinMapProps) {
    const [showRail, setShowRail] = useState(RAIL_VISIBLE_BY_DEFAULT);
    const [iconSize, setIconSize] = useState(DEFAULT_VENUE_ICON_SIZE);

    useEffect(() => {
        let cancelled = false;
        getMapConfig()
            .then((mapConfig) => {
                if (!cancelled) setIconSize(venueIconSize(mapConfig?.venue_icon_size_px));
            })
            // The map works without it, for example before core-api has the endpoint.
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const [closingGroupIds, setClosingGroupIds] = useState<string[]>([]);
    const [lastSelectedGroupId, setLastSelectedGroupId] = useState(selectedGroupId);
    if (selectedGroupId !== lastSelectedGroupId) {
        setLastSelectedGroupId(selectedGroupId);
        const closing = closingGroupIds.filter((id) => id !== selectedGroupId && id !== lastSelectedGroupId);
        setClosingGroupIds(lastSelectedGroupId ? [...closing, lastSelectedGroupId] : closing);
    }
    const handleClosed = useCallback(
        (groupId: string) => setClosingGroupIds((ids) => (ids.includes(groupId) ? ids.filter((id) => id !== groupId) : ids)),
        []
    );

    // Stickers are landmarks, so they stay visible at every zoom. The selected pin must not vanish into a group,
    // and it only joins one again after it has shrunk back.
    function standsAlone(group: PinGroup): boolean {
        return group.markerIconUrl !== null || group.id === selectedGroupId || closingGroupIds.includes(group.id);
    }

    function renderGroup(group: PinGroup) {
        return (
            <GroupMarker
                // Leaflet only reads the options on creation, so new counts need a new marker.
                key={`${group.id}:${group.items.length}:${group.categories.join()}`}
                group={group}
                selected={group.id === selectedGroupId}
                closing={closingGroupIds.includes(group.id)}
                selectedItemId={selectedItemId}
                iconSize={iconSize}
                onSelect={onSelectGroup}
                onClosed={handleClosed}
            />
        );
    }

    return (
        <MapContainer center={BANGKOK_CENTER} zoom={13} scrollWheelZoom zoomControl={false} className="h-full w-full">
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {showRail && <RailLayer />}
            <MarkerClusterGroup
                maxClusterRadius={CLUSTER_RADIUS_PX}
                showCoverageOnHover={false}
                iconCreateFunction={clusterIcon}
            >
                {groups.filter((group) => !standsAlone(group)).map(renderGroup)}
            </MarkerClusterGroup>
            {groups.filter(standsAlone).map(renderGroup)}
            <LocateControl userLocation={userLocation} onLocated={onLocated} bottomOffset={locateBottomOffset} autoLocate={autoLocate} />
            <RailToggle active={showRail} onToggle={() => setShowRail((v) => !v)} bottomOffset={locateBottomOffset ?? "1rem"} />
            <DonateButton bottomOffset={locateBottomOffset ?? "1rem"} sheetOpen={!!selectedGroupId} />
            <FitBounds groups={groups} />
            <PanToSelection groups={groups} selectedGroupId={selectedGroupId} />
            <MapClickHandler onMapClick={onMapClick} />
        </MapContainer>
    );
}
