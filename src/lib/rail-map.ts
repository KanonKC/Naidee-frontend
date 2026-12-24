import type { Feature, FeatureCollection, LineString, MultiLineString, Point } from "geojson";

/** Built by scripts/build-rail-map.mjs from OpenStreetMap. Not edited by hand. */
const RAIL_MAP_URL = "/transit/bangkok-rail.geojson";

export interface RailLineProps {
    kind: "line";
    id: string;
    name_th: string;
    name_en: string;
    color: string;
}

export interface RailStationProps {
    kind: "station";
    name_th: string;
    name_en: string;
    /** One entry per line that stops here, so an interchange has several. */
    stops: { line: string; code: string }[];
}

export type RailLine = Feature<LineString | MultiLineString, RailLineProps>;
export type RailStation = Feature<Point, RailStationProps>;

export interface RailMap {
    lines: RailLine[];
    stations: RailStation[];
}

export async function loadRailMap(signal?: AbortSignal): Promise<RailMap> {
    const res = await fetch(RAIL_MAP_URL, { signal });
    if (!res.ok) throw new Error(`rail map responded with HTTP ${res.status}`);
    const data = (await res.json()) as FeatureCollection;
    return {
        lines: data.features.filter((f): f is RailLine => f.properties?.kind === "line"),
        stations: data.features.filter((f): f is RailStation => f.properties?.kind === "station")
    };
}
