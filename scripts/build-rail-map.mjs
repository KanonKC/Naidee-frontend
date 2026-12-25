/**
 * Builds public/transit/bangkok-rail.geojson, the rail lines drawn on the map.
 *
 *   node scripts/build-rail-map.mjs
 *
 * Track shapes and station positions come from OpenStreetMap (ODbL, credited on
 * the map). Station names, codes and order come from src/lib/rail-stations.json,
 * which was taken from https://transit.source.in.th/. The build stops when the
 * two disagree, so a renamed or newly opened station is noticed instead of
 * silently ending up with the wrong code.
 *
 * When a line is extended: update rail-stations.json, then run this again.
 * Behind an HTTP proxy, run it with NODE_USE_ENV_PROXY=1.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";

// One direction of each line is enough: the two tracks are metres apart.
// `routes` are OSM route relation ids, listed so that their stops, joined
// together, follow the order in rail-stations.json.
const LINES = [
    { id: "blue", name_th: "MRT สายสีน้ำเงิน", name_en: "MRT Blue Line", routes: [444659] },
    { id: "purple", name_th: "MRT สายสีม่วง", name_en: "MRT Purple Line", routes: [6988563] },
    { id: "sukhumvit", name_th: "BTS สายสุขุมวิท", name_en: "BTS Sukhumvit Line", routes: [444651] },
    { id: "silom", name_th: "BTS สายสีลม", name_en: "BTS Silom Line", routes: [2067854] },
    { id: "gold", name_th: "BTS สายสีทอง", name_en: "BTS Gold Line", routes: [11681439] },
    { id: "yellow", name_th: "MRT สายสีเหลือง", name_en: "MRT Yellow Line", routes: [15806897] },
    // The second relation is the Muang Thong Thani branch.
    { id: "pink", name_th: "MRT สายสีชมพู", name_en: "MRT Pink Line", routes: [16740886, 19149752] },
    { id: "dark-red", name_th: "SRT สายสีแดงเข้ม", name_en: "SRT Dark Red Line", routes: [13058384] },
    { id: "light-red", name_th: "SRT สายสีแดงอ่อน", name_en: "SRT Light Red Line", routes: [13178788] },
    { id: "arl", name_th: "แอร์พอร์ต เรล ลิงก์", name_en: "Airport Rail Link", routes: [9921500] }
];

/** Same-named stops of different lines closer than this share one dot. */
const INTERCHANGE_METERS = 60;

const root = new URL("..", import.meta.url);

async function fetchRelation(id) {
    const res = await fetch(`https://api.openstreetmap.org/api/0.6/relation/${id}/full.json`, {
        headers: { "User-Agent": "rail-map-build/1.0" }
    });
    if (!res.ok) throw new Error(`OSM relation ${id} responded with HTTP ${res.status}`);
    const { elements } = await res.json();
    const byKey = new Map(elements.map((el) => [`${el.type}/${el.id}`, el]));
    return { relation: byKey.get(`relation/${id}`), get: (type, ref) => byKey.get(`${type}/${ref}`) };
}

// 5 decimals is about 1 m.
const toPosition = (node) => [Number(node.lon.toFixed(5)), Number(node.lat.toFixed(5))];

/** Joins the relation's track ways, which OSM lists in travel order, into as few parts as possible. */
function trackParts({ relation, get }) {
    const ways = relation.members
        .filter((m) => m.type === "way" && !m.role.startsWith("platform"))
        .map((m) => get("way", m.ref).nodes);
    const parts = [];
    ways.forEach((nodes, i) => {
        const part = parts.at(-1);
        if (part) {
            if (part.at(-1) === nodes[0]) return void part.push(...nodes.slice(1));
            if (part.at(-1) === nodes.at(-1)) return void part.push(...nodes.toReversed().slice(1));
        }
        // A new part starts pointing towards the way that follows it.
        const next = ways[i + 1];
        const reversed = next && (nodes[0] === next[0] || nodes[0] === next.at(-1));
        parts.push(reversed ? nodes.toReversed() : [...nodes]);
    });
    return parts.map((nodes) => nodes.map((ref) => toPosition(get("node", ref))));
}

/** Stops in travel order. stop_inactive marks a station that is not open yet. */
function openStops({ relation, get }) {
    return relation.members
        .filter((m) => m.type === "node" && m.role !== "stop_inactive")
        .map((m) => get("node", m.ref));
}

const normalize = (name) => (name ?? "").replace(/^สถานี|^ชุมทาง|\(.*\)|\s/g, "");

function meters([lngA, latA], [lngB, latB]) {
    const k = Math.PI / 180;
    const x = (lngB - lngA) * k * Math.cos(((latA + latB) / 2) * k);
    return 6371000 * Math.hypot(x, (latB - latA) * k);
}

const official = JSON.parse(await readFile(new URL("src/lib/rail-stations.json", root), "utf8"));
const problems = [];
const lines = [];
const stations = [];

for (const line of LINES) {
    const relations = [];
    for (const id of line.routes) relations.push(await fetchRelation(id));

    lines.push({
        type: "Feature",
        properties: {
            kind: "line",
            id: line.id,
            name_th: line.name_th,
            name_en: line.name_en,
            color: relations[0].relation.tags.colour
        },
        geometry: { type: "MultiLineString", coordinates: relations.flatMap(trackParts) }
    });

    // A loop or a branch passes its junction station twice; keep the first.
    const seen = new Set();
    const stops = relations.flatMap(openStops).filter((node) => {
        if (seen.has(node.id) || (node.tags?.name && seen.has(node.tags.name))) return false;
        seen.add(node.id).add(node.tags?.name);
        return true;
    });

    const expected = official[line.id];
    if (stops.length !== expected.length) {
        problems.push(`${line.id}: OSM has ${stops.length} open stations, expected ${expected.length}`);
        continue;
    }
    expected.forEach(({ code, name_th, name_en }, i) => {
        const osmName = stops[i].tags?.name;
        if (!osmName) console.warn(`${line.id} ${code} ${name_th}: OSM stop has no name, matched by order`);
        else if (normalize(osmName) !== normalize(name_th)) problems.push(`${line.id} ${code}: expected ${name_th}, OSM has ${osmName}`);

        const position = toPosition(stops[i]);
        const stop = { line: line.id, code };
        const shared = stations.find(
            (s) => s.properties.name_th === name_th && meters(s.geometry.coordinates, position) < INTERCHANGE_METERS
        );
        if (shared) shared.properties.stops.push(stop);
        else
            stations.push({
                type: "Feature",
                properties: { kind: "station", name_th, name_en, stops: [stop] },
                geometry: { type: "Point", coordinates: position }
            });
    });
}

if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
}

const features = [...lines, ...stations].map((f) => JSON.stringify(f)).join(",\n");
await mkdir(new URL("public/transit/", root), { recursive: true });
await writeFile(new URL("public/transit/bangkok-rail.geojson", root), `{"type":"FeatureCollection","features":[\n${features}\n]}\n`);
console.log(`${lines.length} lines, ${stations.length} station dots`);
