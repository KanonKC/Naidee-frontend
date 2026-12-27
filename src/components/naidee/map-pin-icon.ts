import L from "leaflet";
import { categoryColorVar } from "@/lib/categories";

/** Marker root. On mouse hover, the GROW_CLASS part inside it gets slightly bigger. Styles are in globals.css. */
const PIN_CLASS = "naidee-pin";
/** The circle of a pin (not its pointed tip), or the picture of a venue sticker. */
const GROW_CLASS = "naidee-pin-grow";

function pinHtml(color: string, selected: boolean): string {
    return `
        <span style="position:absolute;left:50%;bottom:2px;width:10px;height:10px;background:${color};transform:translateX(-50%) rotate(45deg);border-radius:2px"></span>
        <span class="${GROW_CLASS}" style="position:absolute;inset:0 0 8px 0;border-radius:50%;background:${color};border:3px solid #fff;box-sizing:border-box;box-shadow:${selected ? "var(--shadow-pin-selected)" : "var(--shadow-pin)"};display:flex;align-items:center;justify-content:center">
          <span style="width:${selected ? 10 : 8}px;height:${selected ? 10 : 8}px;border-radius:50%;background:#fff"></span>
        </span>`;
}

/** CSS background with an equal slice for each of the first 4 categories. */
function ringBackground(categories: string[]): string {
    const colors = categories.slice(0, 4).map(categoryColorVar);
    return colors.length > 1
        ? `conic-gradient(${colors
              .map((color, index) => `${color} ${(index * 100) / colors.length}% ${((index + 1) * 100) / colors.length}%`)
              .join(",")})`
        : colors[0] ?? "var(--naidee-orange-600)";
}

/**
 * Ring of up to 4 category colours around a white disc with the event count.
 * Fills its parent, which must be positioned. `small` is the badge on a venue sticker.
 */
function countRingHtml(count: number, categories: string[], small = false): string {
    const ring = ringBackground(categories);
    return `<span style="position:absolute;inset:0;box-sizing:border-box;border-radius:50%;border:${small ? 2 : 3}px solid #fff;background:${ring} border-box;display:flex;align-items:center;justify-content:center">
          <span style="width:77%;height:77%;border-radius:50%;background:#fff;color:var(--naidee-stone-900);font-family:var(--font-sans);font-size:${small ? 11 : 13}px;font-weight:700;font-variant-numeric:tabular-nums;display:flex;align-items:center;justify-content:center">${count}</span>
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

/** Escaped for a double-quoted HTML attribute. */
function escapeAttribute(value: string): string {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * Pin of a venue with one event: the post's image in the normal size of a pin. The
 * white dot of the default pin is underneath, for when there is no image or it fails.
 */
export function createEventPinIcon(category: string | null, imageUrl: string | null): L.DivIcon {
    if (!imageUrl) return createPinIcon(category, false);
    const color = categoryColorVar(category);
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div style="position:relative;width:32px;height:40px">
        <span style="position:absolute;left:50%;bottom:2px;width:10px;height:10px;background:${color};transform:translateX(-50%) rotate(45deg);border-radius:2px"></span>
        <span class="${GROW_CLASS}" style="position:absolute;inset:0 0 8px 0;border-radius:50%;background:${color};border:2px solid #fff;box-sizing:border-box;box-shadow:var(--shadow-pin);display:flex;align-items:center;justify-content:center">
          <span style="width:8px;height:8px;border-radius:50%;background:#fff"></span>
          <img src="${escapeAttribute(imageUrl)}" alt="" draggable="false" style="position:absolute;inset:2px;width:24px;height:24px;border-radius:50%;object-fit:cover" onerror="this.remove()" />
        </span>
      </div>`,
        iconSize: [32, 40],
        iconAnchor: [16, 40]
    });
}

const PHOTO_PIN_SIZE = 72;
/** Scale at which the image frame of a photo pin looks like the default pin's white dot. */
const DOT_IMAGE_SCALE = 0.25;

/**
 * Selected pin, which grows and shows a post's image. It starts as the pin it
 * replaces: the small image (`smallImageUrl`) or a white dot for one event, the
 * white disc with the count for several. setPhotoPinEvent fills in the sharp image
 * and the event's colour. Animated in globals.css.
 */
export function createPhotoPinIcon(categories: string[], count: number, smallImageUrl: string | null): L.DivIcon {
    const size = PHOTO_PIN_SIZE;
    const height = size + 9;
    const multi = count > 1;
    const background = multi ? ringBackground(categories) : categoryColorVar(categories[0] ?? null);
    const startScale = (multi ? 40 : 32) / size;
    const smallImage = multi ? null : smallImageUrl;
    // How much of the pin the image fills before it opens.
    const imageStart = multi ? 0.75 : smallImage ? 0.9 : DOT_IMAGE_SCALE;
    const imageStyle = smallImage ? `;background:#fff url(&quot;${escapeAttribute(smallImage)}&quot;) center/cover` : "";
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div style="position:relative;width:${size}px;height:${height}px">
        <div class="naidee-photo-pin" style="--pin-start:${startScale};--image-start:${imageStart};position:absolute;inset:0;filter:drop-shadow(var(--shadow-pin-selected))">
          <span style="position:absolute;left:50%;bottom:3px;width:16px;height:16px;background:${multi ? "#fff" : background};transform:translateX(-50%) rotate(45deg);border-radius:2px"></span>
          <span style="position:absolute;inset:0 0 9px 0;border-radius:50%;background:${background} border-box;border:3px solid #fff;box-sizing:border-box"></span>
          ${multi ? `<span class="naidee-photo-pin-ring" style="position:absolute;inset:0 0 9px 0;border-radius:50%;border:3px solid #fff;box-sizing:border-box"></span>` : ""}
          <span class="naidee-photo-pin-image" style="left:6px;top:6px;width:${size - 12}px;height:${size - 12}px${imageStyle}">${multi ? count : ""}</span>
        </div>
      </div>`,
        iconSize: [size, height],
        iconAnchor: [size / 2, height]
    });
}

/** Shows one event in a photo pin: its image, and for a venue with several events its colour all around. */
export function setPhotoPinEvent(
    marker: HTMLElement,
    event: { category: string | null; imageUrl: string | null; fallbackImageUrl: string | null }
): void {
    const ring = marker.querySelector<HTMLElement>(".naidee-photo-pin-ring");
    if (ring) ring.style.backgroundColor = categoryColorVar(event.category);
    setPhotoPinImage(marker, event.imageUrl, event.fallbackImageUrl);
}

/**
 * Shows `url` in a photo pin once it has loaded. The first image opens with the pin;
 * a later one opens over the image before it. With no image, or if `fallbackUrl` fails
 * too, the pin goes back to its white dot or count.
 */
function setPhotoPinImage(marker: HTMLElement, url: string | null, fallbackUrl: string | null): void {
    const frame = marker.querySelector<HTMLElement>(".naidee-photo-pin-image");
    if (!frame || (frame.dataset.url ?? null) === url) return;

    const clear = () => {
        frame.classList.remove("is-loaded");
        frame.querySelectorAll("img").forEach((img) => img.remove());
        if (frame.style.backgroundImage) {
            frame.style.background = "";
            frame.style.setProperty("--image-start", String(DOT_IMAGE_SCALE));
        }
    };
    if (!url) {
        delete frame.dataset.url;
        clear();
        return;
    }
    frame.dataset.url = url;
    // The user may pick yet another event while this image loads.
    const isCurrent = () => frame.dataset.url === url;

    const image = document.createElement("img");
    image.alt = "";
    image.draggable = false;
    // Inline, because Leaflet's own CSS sets the width of images in markers.
    image.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border-radius:50%;object-fit:cover";
    image.onload = () => {
        if (!isCurrent()) return;
        const previous = Array.from(frame.querySelectorAll("img"));
        if (previous.length > 0) image.className = "naidee-photo-pin-swap";
        frame.append(image);
        frame.classList.add("is-loaded");
        Promise.all(image.getAnimations().map((animation) => animation.finished))
            .then(() => previous.forEach((img) => img.remove()))
            // Cancelled because the image or the whole marker was removed.
            .catch(() => {});
    };
    let triedFallback = false;
    image.onerror = () => {
        if (!isCurrent()) return;
        if (!triedFallback && fallbackUrl && fallbackUrl !== url) {
            triedFallback = true;
            image.src = fallbackUrl;
        } else {
            clear();
        }
    };
    image.src = url;
}

/** How long a photo pin takes to shrink back. Matches globals.css. */
export const PHOTO_PIN_CLOSE_MS = 450;

/** Plays the photo pin's animation backwards, or opens it again if it was closing. */
export function setPhotoPinClosing(marker: HTMLElement, closing: boolean): void {
    const pin = marker.querySelector<HTMLElement>(".naidee-photo-pin");
    const image = marker.querySelector<HTMLElement>(".naidee-photo-pin-image");
    if (!pin || !image || pin.classList.contains("is-closing") === closing) return;
    if (closing) {
        // It may still be opening, so shrink from its current size.
        pin.style.setProperty("--pin-from", getComputedStyle(pin).scale);
        pin.style.setProperty("--image-from", getComputedStyle(image).scale);
    }
    pin.classList.toggle("is-closing", closing);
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
/** White outline added around a sticker, as a share of its height. */
const VENUE_ICON_OUTLINE = 0.05;

/** The admin's icon size, or the default if core-api sent something unusable. */
export function venueIconSize(value: unknown): number {
    return Number.isInteger(value) && (value as number) >= 16 && (value as number) <= 128 ? (value as number) : DEFAULT_VENUE_ICON_SIZE;
}

/**
 * Venue sticker shown instead of the default pin. If the image fails to load,
 * it hides itself and the default pin underneath takes its place.
 * `size` is the unselected height in px; the default pin keeps its own size.
 * `count` > 1 adds a small count ring, the same design as the multi-event pin.
 */
export function createVenueIcon(
    src: string,
    categories: string[],
    selected: boolean,
    count = 1,
    size = DEFAULT_VENUE_ICON_SIZE
): L.DivIcon {
    const scaled = selected ? size * VENUE_ICON_SELECTED_SCALE : size;
    const width = Math.round(scaled * VENUE_ICON_ASPECT);
    const height = Math.round(scaled);
    const pinSize = selected ? 44 : 32;
    const pinHeight = pinSize + 8;
    const color = categoryColorVar(categories[0] ?? null);
    const edge = (scaled * VENUE_ICON_OUTLINE).toFixed(1);
    const outline = `drop-shadow(${edge}px 0 0 #fff) drop-shadow(-${edge}px 0 0 #fff) drop-shadow(0 ${edge}px 0 #fff) drop-shadow(0 -${edge}px 0 #fff)`;
    const badge =
        count > 1
            ? `<span style="position:absolute;top:-12px;right:-14px;width:28px;height:28px;border-radius:50%;box-shadow:var(--shadow-pin)">${countRingHtml(count, categories, true)}</span>`
            : "";
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div style="position:relative;width:${width}px;height:${height}px;transform:${selected ? "translateY(-6px)" : "none"}">
        <img class="${GROW_CLASS}" src="${src}" alt="" draggable="false" style="display:block;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:${outline} drop-shadow(0 2px 3px rgba(0,0,0,${selected ? 0.35 : 0.25}))" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" />
        <div style="display:none;position:absolute;left:50%;bottom:0;width:${pinSize}px;height:${pinHeight}px;transform:translateX(-50%)">${pinHtml(color, selected)}
        </div>${badge}
      </div>`,
        iconSize: [width, height],
        iconAnchor: [width / 2, height]
    });
}

/** One venue with several events: the count ring with a white tip pointing at the place. */
export function createMultiEventPinIcon(count: number, categories: string[]): L.DivIcon {
    const size = 40;
    const height = size + 9;
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div style="position:relative;width:${size}px;height:${height}px;filter:drop-shadow(var(--shadow-pin))">
        <span style="position:absolute;left:50%;bottom:3px;width:16px;height:16px;background:#fff;transform:translateX(-50%) rotate(45deg);border-radius:2px"></span>
        <span class="${GROW_CLASS}" style="position:absolute;left:0;top:0;width:${size}px;height:${size}px">${countRingHtml(count, categories)}</span>
      </div>`,
        iconSize: [size, height],
        iconAnchor: [size / 2, height]
    });
}

/** Several venues grouped because they are close together at this zoom. `count` is their total events. */
export function createClusterIcon(count: number, categories: string[] = []): L.DivIcon {
    return L.divIcon({
        className: PIN_CLASS,
        html: `
      <div class="${GROW_CLASS}" style="position:relative;width:40px;height:40px;border-radius:50%;box-shadow:var(--shadow-pin)">${countRingHtml(count, categories)}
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
