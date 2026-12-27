const dateTime = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
});

export function formatTime(iso: string | null | undefined): string {
    return iso ? dateTime.format(new Date(iso)) : "-";
}

const dateTimeWithYear = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short"
});

/** With the year, for dates that can be long ago. */
export function formatDateTime(iso: string): string {
    return dateTimeWithYear.format(new Date(iso));
}

export function formatDuration(ms: number): string {
    if (ms < 1000) return `${ms} ms`;
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds} วิ`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} นาที ${seconds % 60} วิ`;
    return `${Math.floor(minutes / 60)} ชม. ${minutes % 60} นาที`;
}

export function formatRelative(iso: string | null | undefined): string {
    if (!iso) return "-";
    const diff = new Date(iso).getTime() - Date.now();
    const minutes = Math.round(Math.abs(diff) / 60000);
    const text = minutes < 1 ? "ไม่ถึงนาที" : minutes < 60 ? `${minutes} นาที` : `${Math.round(minutes / 60)} ชม.`;
    return diff >= 0 ? `อีก ${text}` : `${text}ที่แล้ว`;
}

export const COUNTER_LABEL: Record<string, string> = {
    sources_total: "accounts",
    sources_ok: "ok",
    sources_failed: "failed",
    posts_new: "new posts",
    posts_updated: "updated",
    posts_submitted: "submitted",
    posts_succeeded: "succeeded",
    posts_failed: "failed",
    events_found: "events found",
    events_geocoded: "geocoded",
    stations_fetched: "stations",
    venues_updated: "venues updated",
    venues_failed: "failed",
    venues_with_station: "near a station",
    posts_fetched: "fetched",
    places_new: "new shops",
    places_geocoded: "pinned",
    places_not_found: "without a pin"
};

/** How the walking times of a run were worked out. */
export const ROUTER_LABEL: Record<string, string> = {
    osrm: "OSRM (เส้นทางเดินจริง)",
    haversine: "ประมาณจากระยะเส้นตรง (ไม่ได้ตั้ง OSRM_BASE_URL)"
};
