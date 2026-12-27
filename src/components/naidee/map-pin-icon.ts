import L from "leaflet";
import { categoryColorVar } from "@/lib/categories";

/** Marker root. On mouse hover, the GROW_CLASS part inside it gets slightly bigger. Styles are in globals.css. */
const PIN_CLASS = "naidee-pin";
/** The circle of a pin (not its pointed tip), or the picture of a venue sticker. */
const GROW_CLASS = "naidee-pin-grow";

function pinHtml(color: string, selected: boolean): string {
    return `
        <span style="position:absolute;left:50%;bottom:2px;width:10px;height:10px;background:${color};transform:translateX(-50%) rotate(45deg);border-radius:2px"></span>
        <span class="${GROW_CLASS}" style="position:absolute;inset:0 0 6px 0;border-radius:50%;background:${color};border:3px solid #fff;box-sizing:border-box;box-shadow:${selected ? "var(--shadow-pin-selected)" : "var(--shadow-pin)"};display:flex;align-items:center;justify-content:center">
          <span style="width:${selected ? 10 : 8}px;height:${selected ? 10 : 8}px;border-radius:50%;background:#fff"></span>
        </span>`;
}

export function createPinIcon(category: string | null, selected: boolean): L.DivIcon {
    const color = categoryColorVar(category);
    const size = selected ? 44 : 32;
    const height = size + 8;
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div style="position:relative;width:${size}px;height:${height}px;transform:${selected ? "translateY(-6px)" : "none"}">${pinHtml(color, selected)}
      </div>`,
        iconSize: [size, height],
        iconAnchor: [size / 2, height]
    });
}

const VENUE_ICON_BASE = process.env.NEXT_PUBLIC_VENUE_ICON_BASE ?? "/venue-icons/";
// Same rule the API enforces on Venue.marker_icon. Re-checked here because the
// value is interpolated into marker HTML.
const VENUE_ICON_FILENAME = /^[a-z0-9-]+\.(png|webp)$/;

/** Resolves a Venue.marker_icon filename to a URL, or null if it is missing or malformed. */
export function venueIconUrl(markerIcon: string | null | undefined): string | null {
    if (!markerIcon || !VENUE_ICON_FILENAME.test(markerIcon)) return null;
    return `${VENUE_ICON_BASE.replace(/\/?$/, "/")}${markerIcon}`;
}

/** Icon height when the admin setting (VENUE_ICON_SIZE_PX) cannot be read. */
export const DEFAULT_VENUE_ICON_SIZE = 32;
const VENUE_ICON_ASPECT = 1.5;
const VENUE_ICON_SELECTED_SCALE = 4 / 3;

/** The admin's icon size, or the default if core-api sent something unusable. */
export function venueIconSize(value: unknown): number {
    return Number.isInteger(value) && (value as number) >= 16 && (value as number) <= 128 ? (value as number) : DEFAULT_VENUE_ICON_SIZE;
}

/**
 * Venue sticker shown instead of the default pin. If the image fails to load,
 * it hides itself and the default pin underneath takes its place.
 * `size` is the unselected height in px; the default pin keeps its own size.
 * `count` > 1 adds a number badge (replaces the cluster icon for that venue).
 */
export function createVenueIcon(
    src: string,
    category: string | null,
    selected: boolean,
    count = 1,
    size = DEFAULT_VENUE_ICON_SIZE
): L.DivIcon {
    const scaled = selected ? size * VENUE_ICON_SELECTED_SCALE : size;
    const width = Math.round(scaled * VENUE_ICON_ASPECT);
    const height = Math.round(scaled);
    const pinSize = selected ? 44 : 32;
    const pinHeight = pinSize + 8;
    const color = categoryColorVar(category);
    const badge =
        count > 1
            ? `<span style="position:absolute;top:-6px;right:-8px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:var(--naidee-orange-600);border:2px solid #fff;color:#fff;font-family:var(--font-sans);font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;line-height:16px;text-align:center;box-shadow:var(--shadow-pin)">${count}</span>`
            : "";
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div style="position:relative;width:${width}px;height:${height}px;transform:${selected ? "translateY(-6px)" : "none"}">
        <img class="${GROW_CLASS}" src="${src}" alt="" draggable="false" style="display:block;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 2px 3px rgba(0,0,0,${selected ? 0.35 : 0.25}))" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" />
        <div style="display:none;position:absolute;left:50%;bottom:0;width:${pinSize}px;height:${pinHeight}px;transform:translateX(-50%)">${pinHtml(color, selected)}
        </div>${badge}
      </div>`,
        iconSize: [width, height],
        iconAnchor: [width / 2, height]
    });
}

export function createClusterIcon(count: number, categories: string[] = []): L.DivIcon {
    const colors = categories.slice(0, 4).map(categoryColorVar);
    const ring =
        colors.length > 1
            ? `conic-gradient(${colors
                  .map((color, index) => `${color} ${(index * 100) / colors.length}% ${((index + 1) * 100) / colors.length}%`)
                  .join(",")})`
            : colors[0] ?? "var(--naidee-orange-600)";
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div class="${GROW_CLASS}" style="width:40px;height:40px;border-radius:50%;border:3px solid #fff;background:${ring};box-shadow:var(--shadow-pin);display:flex;align-items:center;justify-content:center">
        <span style="width:26px;height:26px;border-radius:50%;background:#fff;color:var(--naidee-stone-900);font-family:var(--font-sans);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;display:flex;align-items:center;justify-content:center">${count}</span>
      </div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
    });
}

export function createUserLocationIcon(): L.DivIcon {
    return L.divIcon({
        className: "",
        html: `<div style="width:16px;height:16px;border-radius:50%;background:#3B82F6;border:3px solid #fff;box-shadow:var(--shadow-pin)"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8]
    });
}
