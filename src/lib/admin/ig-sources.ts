import { AdminApiError } from "@/lib/admin/api";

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

/** Why looking an account up on Instagram failed, or the plain message of any other error. */
export function igSourceError(error: unknown): string {
    const code = error instanceof AdminApiError ? (error.body as { details?: { code?: string } } | null)?.details?.code : undefined;
    return (code && LOOKUP_ERROR[code]) || (error as Error).message;
}
