export type IgSourceKind = "event" | "food";

export const KIND_LABEL: Record<IgSourceKind, string> = { event: "อีเวนต์", food: "ของกิน" };

/** A row of ig_sources. Everything below is_active is written by the ingestion service. */
export interface IgSource {
    id: string;
    username: string;
    display_name: string | null;
    /** Missing from a core-api older than the food map. */
    kind?: IgSourceKind;
    is_active: boolean;
    last_synced_at: string | null;
    last_error: string | null;
    consecutive_failures: number;
    created_at: string;
    updated_at: string;
    post_count: number;
}

/** Same reading as core-api: "@Name" and a profile link are both the account "name". */
export function normalizeIgUsername(value: string): string {
    return value
        .trim()
        .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, "")
        .replace(/[/?#].*$/, "")
        .replace(/^@/, "")
        .toLowerCase();
}

export const isIgUsername = (value: string) => /^[a-z0-9._]{1,30}$/.test(value);

export const hasProblem = (source: IgSource) => source.last_error !== null || source.consecutive_failures > 0;

export function matchesIgSource(source: IgSource, query: string): boolean {
    const text = [source.id, source.username, source.display_name, source.last_error].join(" ").toLowerCase();
    return query
        .toLowerCase()
        .split(/\s+/)
        .every((word) => text.includes(word));
}
