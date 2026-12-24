import type { EventDetail, NearestStation } from "@/lib/types";
import { isNearTransit } from "@/lib/transit";
import officialStations from "@/lib/rail-stations.json";

type LineId = keyof typeof officialStations;

interface LineInfo {
    /** Short name for a tab. */
    name: string;
    fullName: string;
    /** From https://transit.source.in.th/, like the codes in rail-stations.json. */
    color: string;
    /** Finds the line in the names OpenStreetMap uses, e.g. "MRT Blue Line", "Pink Line MRT". */
    match: RegExp;
}

const LINES: Record<LineId, LineInfo> = {
    sukhumvit: { name: "BTS สุขุมวิท", fullName: "BTS สายสุขุมวิท", color: "#7AB420", match: /sukhumvit/i },
    silom: { name: "BTS สีลม", fullName: "BTS สายสีลม", color: "#00807D", match: /silom/i },
    gold: { name: "BTS สีทอง", fullName: "BTS สายสีทอง", color: "#A88B34", match: /gold/i },
    blue: { name: "MRT น้ำเงิน", fullName: "MRT สายสีน้ำเงิน", color: "#1C398D", match: /blue/i },
    purple: { name: "MRT ม่วง", fullName: "MRT สายสีม่วง", color: "#5C2D90", match: /purple/i },
    yellow: { name: "MRT เหลือง", fullName: "MRT สายสีเหลือง", color: "#FAD53D", match: /yellow/i },
    // The Muang Thong Thani branch is mapped as a line of its own.
    pink: { name: "MRT ชมพู", fullName: "MRT สายสีชมพู", color: "#D76886", match: /pink|muang thong/i },
    "dark-red": { name: "SRT แดงเข้ม", fullName: "SRT สายสีแดงเข้ม", color: "#BC1320", match: /dark red/i },
    "light-red": { name: "SRT แดงอ่อน", fullName: "SRT สายสีแดงอ่อน", color: "#D05A63", match: /light red/i },
    arl: { name: "ARL", fullName: "แอร์พอร์ต เรล ลิงก์", color: "#7E171A", match: /airport rail|^arl/i }
};
const LINE_IDS = Object.keys(LINES) as LineId[];
/** For a line we do not know yet. */
const UNKNOWN_COLOR = "#78716C";

export interface NearbyStop {
    /** null when the station is not in rail-stations.json, e.g. just opened. */
    code: string | null;
    name: string;
    walkMin: number;
    /** Other lines to change to here. */
    otherLines: { name: string; color: string }[];
}

export interface NearbyLine {
    id: string;
    name: string;
    fullName: string;
    color: string;
    /** Closest first, never empty. */
    stops: NearbyStop[];
}

// Same rule as scripts/build-rail-map.mjs: spelling differs in prefixes, brackets and spaces.
const normalizeThai = (name: string) => name.replace(/^สถานี|^ชุมทาง|\(.*\)|\s/g, "");
const normalizeEnglish = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

function findOfficial(line: LineId, station: NearestStation) {
    const thai = normalizeThai(station.name_th ?? station.name);
    const english = normalizeEnglish(station.name);
    return officialStations[line].find(
        (s) => normalizeThai(s.name_th) === thai || normalizeEnglish(s.name_en) === english
    );
}

function toStop(station: NearestStation, line: LineId | undefined): NearbyStop {
    const official = line && findOfficial(line, station);
    return {
        code: official?.code ?? null,
        name: official?.name_th ?? station.name_th ?? station.name,
        walkMin: Math.max(1, station.walk_min),
        otherLines: official
            ? LINE_IDS.filter(
                  (id) => id !== line && officialStations[id].some((s) => s.name_th === official.name_th)
              ).map((id) => LINES[id])
            : []
    };
}

/**
 * The stations near an event's venue, grouped by line, closest line first.
 * Empty when no station is within the near threshold.
 */
export function nearbyStations(event: EventDetail): NearbyLine[] {
    if (!event.venue || !isNearTransit(event)) return [];
    // An older core-api only knows the closest station.
    const stations = event.venue.nearby_stations ?? [event.venue.nearest_station].filter((s) => s != null);

    const lines = new Map<string, NearbyLine>();
    for (const station of [...stations].sort((a, b) => a.walk_min - b.walk_min)) {
        const id = LINE_IDS.find((key) => LINES[key].match.test(station.line));
        const info = id ? LINES[id] : { name: station.line, fullName: station.line, color: UNKNOWN_COLOR };
        const key = id ?? station.line;
        const line = lines.get(key) ?? { id: key, name: info.name, fullName: info.fullName, color: info.color, stops: [] };
        lines.set(key, line);

        const stop = toStop(station, id);
        // OpenStreetMap also lists extra services, e.g. "BTS Silom Line Supplementary Route".
        if (!line.stops.some((s) => s.name === stop.name)) line.stops.push(stop);
    }
    return [...lines.values()];
}
