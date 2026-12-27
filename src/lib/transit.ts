import type { NearestStation, TransitInfo } from "@/lib/types";

/** True when the venue or food place has a BTS/MRT station within the core-api walking threshold (10 min). */
export function isNearTransit(place: TransitInfo | null): boolean {
    return place?.near_transit === true;
}

/** "BTS Sukhumvit Line" -> "BTS", "MRT Blue Line" -> "MRT", "Airport Rail Link" -> "ARL". */
function systemPrefix(line: string): string {
    const upper = line.toUpperCase();
    if (upper.startsWith("BTS")) return "BTS";
    if (upper.startsWith("MRT")) return "MRT";
    if (upper.includes("AIRPORT RAIL LINK") || upper.startsWith("ARL")) return "ARL";
    if (upper.startsWith("SRT")) return "SRT";
    return "";
}

/** "BTS สยาม" */
export function stationName(station: NearestStation): string {
    const name = station.name_th ?? station.name;
    const prefix = systemPrefix(station.line);
    return prefix ? `${prefix} ${name}` : name;
}

/** "เดิน 6 นาทีจาก BTS สยาม", or null when the place is not near a station. */
export function nearestStationLabel(place: TransitInfo | null): string | null {
    const station = place?.nearest_station;
    if (!station || !isNearTransit(place)) return null;
    return `เดิน ${Math.max(1, station.walk_min)} นาทีจาก ${stationName(station)}`;
}
