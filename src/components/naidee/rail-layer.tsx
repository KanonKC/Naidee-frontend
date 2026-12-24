"use client";

import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CircleMarker, Pane, Polyline, Popup, useMap, useMapEvents } from "react-leaflet";
import type { LatLngTuple } from "leaflet";
import type { Position } from "geojson";
import { TrainFrontIcon } from "lucide-react";
import { loadRailMap, type RailLine, type RailMap, type RailStation } from "@/lib/rail-map";

/** Station dots only appear from this zoom up; below it they would merge into a blob. */
const STATION_MIN_ZOOM = 13;
/** Whether the rail lines are drawn when the page first opens. */
export const RAIL_VISIBLE_BY_DEFAULT = true;

// Above the basemap tiles (200), below the event pins (markerPane, 600), so a
// pin always wins both visually and for taps.
const LINE_PANE_Z = 410;
const STATION_PANE_Z = 420;

const toLatLng = ([lng, lat]: Position): LatLngTuple => [lat, lng];

function linePositions({ geometry }: RailLine): LatLngTuple[][] {
    return geometry.type === "LineString"
        ? [geometry.coordinates.map(toLatLng)]
        : geometry.coordinates.map((part) => part.map(toLatLng));
}

function StationPopup({ station, lines }: { station: RailStation; lines: Map<string, RailLine> }) {
    const { name_th, name_en, stops } = station.properties;
    return (
        <Popup
            // Without this it inherits the station pane and other dots draw on top of it.
            pane="popupPane"
            closeButton={false}
            // Keeps the popup clear of the floating search bar and filter chips.
            autoPanPaddingTopLeft={[12, 116]}
            autoPanPaddingBottomRight={[12, 12]}
        >
            <div className="font-sans">
                <div className="text-[14px] font-bold text-foreground">{name_th}</div>
                <div className="text-[12px] text-muted-foreground">{name_en}</div>
                {stops.map((stop) => {
                    const line = lines.get(stop.line)?.properties;
                    return (
                        <div key={`${stop.line}-${stop.code}`} className="mt-1 flex items-center gap-1.5 text-[12px] text-foreground">
                            <span
                                className="size-2.5 shrink-0 rounded-full"
                                style={{ background: line?.color }}
                            />
                            <span className="font-semibold tabular-nums">{stop.code}</span>
                            <span>{line?.name_th}</span>
                        </div>
                    );
                })}
            </div>
        </Popup>
    );
}

/** Coloured rail lines, plus station dots that show the station name when tapped. */
export function RailLayer() {
    const map = useMap();
    const [zoom, setZoom] = useState(() => map.getZoom());
    const [rail, setRail] = useState<RailMap | null>(null);

    useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

    useEffect(() => {
        const controller = new AbortController();
        loadRailMap(controller.signal)
            .then(setRail)
            .catch((err) => {
                // The map is fully usable without the lines, so this is not worth an error screen.
                if (!controller.signal.aborted) console.error("rail map failed to load", err);
            });
        return () => controller.abort();
    }, []);

    if (!rail) return null;

    const lines = new Map(rail.lines.map((line) => [line.properties.id, line]));

    return (
        <>
            <Pane name="rail-lines" style={{ zIndex: LINE_PANE_Z, pointerEvents: "none" }}>
                {rail.lines.map((line) => {
                    const positions = linePositions(line);
                    return (
                        <Fragment key={line.properties.id}>
                            {/* White casing keeps the colour readable over busy streets. */}
                            <Polyline positions={positions} interactive={false} pathOptions={{ color: "#fff", weight: 7, opacity: 0.85 }} />
                            <Polyline positions={positions} interactive={false} pathOptions={{ color: line.properties.color, weight: 4, opacity: 1 }} />
                        </Fragment>
                    );
                })}
            </Pane>
            <Pane name="rail-stations" style={{ zIndex: STATION_PANE_Z }}>
                {zoom >= STATION_MIN_ZOOM &&
                    rail.stations.map((station) => {
                        const { stops, name_en } = station.properties;
                        const center = toLatLng(station.geometry.coordinates);
                        const interchange = stops.length > 1;
                        const color = interchange ? "#292524" : lines.get(stops[0].line)?.properties.color;
                        return (
                            <Fragment key={`${name_en}-${stops[0].code}`}>
                                <CircleMarker
                                    center={center}
                                    radius={interchange ? 6 : 5}
                                    interactive={false}
                                    pathOptions={{ color, weight: 2.5, fillColor: "#fff", fillOpacity: 1 }}
                                />
                                {/* Invisible, finger-sized tap target over the small dot. */}
                                <CircleMarker
                                    center={center}
                                    radius={14}
                                    bubblingMouseEvents={false}
                                    pathOptions={{ stroke: false, fillOpacity: 0 }}
                                >
                                    <StationPopup station={station} lines={lines} />
                                </CircleMarker>
                            </Fragment>
                        );
                    })}
            </Pane>
        </>
    );
}

/** Floating on/off button, stacked above the locate button. */
export function RailToggle({
    active,
    onToggle,
    bottomOffset
}: {
    active: boolean;
    onToggle: () => void;
    bottomOffset: string;
}) {
    return createPortal(
        <button
            type="button"
            onClick={onToggle}
            aria-label="เส้นทางรถไฟฟ้า"
            aria-pressed={active}
            className="fixed right-3 z-50 flex size-12 cursor-pointer items-center justify-center rounded-full lg:right-[432px]"
            style={{
                bottom: `calc(${bottomOffset} + 60px)`,
                background: active ? "var(--primary)" : "#fff",
                color: active ? "var(--primary-foreground)" : "var(--naidee-stone-800)",
                boxShadow: "var(--shadow-float)",
                transition: "bottom 280ms cubic-bezier(0.32,0.72,0,1), background 150ms ease-out"
            }}
        >
            <TrainFrontIcon className="size-5.5" />
        </button>,
        document.body
    );
}
