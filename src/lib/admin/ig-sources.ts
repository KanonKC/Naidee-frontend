import { AdminApiError, adminFetch } from "@/lib/admin/api";

export type IgSourceKind = "event" | "food";

export const KIND_LABEL: Record<IgSourceKind, string> = { event: "อีเวนต์", food: "ของกิน" };

/** A row of ig_sources. Everything below is_active is written by the ingestion service. */
export interface IgSource {
    id: string;
    username: string;
    /** The name on Instagram. */
    display_name: string | null;
    /** Our own copy of the profile picture. Missing from a core-api older than username-only adding. */
    profile_image_url?: string | null;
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

const LOOKUP_ERROR: Record<string, string> = {
    ig_account_not_found: "ไม่พบบัญชีนี้ใน Instagram หรือไม่ใช่บัญชี Business / Creator",
    ig_token_rejected: "ตรวจสอบไม่ได้ เพราะ Instagram ไม่รับ IG_ACCESS_TOKEN ตัวปัจจุบัน ต้องเปลี่ยน token ที่หน้า IG Token ก่อน",
    ig_rate_limited: "ตรวจสอบไม่ได้ เพราะเรียก Instagram ครบโควตาแล้ว รอสักพักแล้วลองใหม่",
    ig_unavailable: "Instagram ไม่ตอบ ลองใหม่อีกครั้ง"
};

const errorCode = (error: unknown) => (error instanceof AdminApiError ? (error.body as { details?: { code?: string } } | null)?.details?.code : undefined);

/** Why looking an account up on Instagram failed, or the plain message of any other error. */
export function igSourceError(error: unknown): string {
    const code = errorCode(error);
    return (code && LOOKUP_ERROR[code]) || (error as Error).message;
}

/** Reads the name and picture of one source from Instagram again. */
export async function refreshIgProfile(id: string): Promise<IgSource> {
    return (await adminFetch<{ data: IgSource }>(`ig-sources/${id}/refresh-profile`, { method: "POST" })).data;
}

/** When core-api is older than the IG_PROFILE_BATCH_SIZE setting. */
export const DEFAULT_REFRESH_BATCH = 10;

export interface RefreshProgress {
    batch_size: number;
    total: number;
    updated: number;
    /** Updated, but the picture could not be copied. */
    without_picture: string[];
    failed: { username: string; reason: string }[];
    /** Why the rest was not tried: it would have failed the same way. */
    stopped: string | null;
    running: boolean;
}

/**
 * Refreshes every source, a batch at a time, so Instagram and our services
 * never get more than batchSize lookups at once. Sources without a picture
 * go first, so trying again after a rate limit gets further.
 */
export async function refreshAllIgProfiles(sources: IgSource[], batchSize: number, onSaved: (source: IgSource) => void, onProgress: (progress: RefreshProgress) => void, signal: AbortSignal): Promise<void> {
    const queue = [...sources].sort((a, b) => Number(Boolean(a.profile_image_url)) - Number(Boolean(b.profile_image_url)));
    const progress: RefreshProgress = { batch_size: batchSize, total: queue.length, updated: 0, without_picture: [], failed: [], stopped: null, running: true };
    const report = () => !signal.aborted && onProgress({ ...progress, without_picture: [...progress.without_picture], failed: [...progress.failed] });

    report();
    for (let start = 0; start < queue.length && !progress.stopped && !signal.aborted; start += batchSize) {
        await Promise.all(
            queue.slice(start, start + batchSize).map(async (source) => {
                try {
                    const saved = await refreshIgProfile(source.id);
                    progress.updated++;
                    if (!saved.profile_image_url) progress.without_picture.push(source.username);
                    if (!signal.aborted) onSaved(saved);
                } catch (error) {
                    const reason = igSourceError(error);
                    progress.failed.push({ username: source.username, reason });
                    const status = error instanceof AdminApiError ? error.status : 0;
                    if (["ig_token_rejected", "ig_rate_limited"].includes(errorCode(error) ?? "") || [0, 401, 502].includes(status)) progress.stopped = reason;
                }
                report();
            })
        );
    }
    progress.running = false;
    report();
}
