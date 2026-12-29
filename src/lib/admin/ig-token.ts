import { AdminApiError } from "@/lib/admin/api";

export const GRAPH_EXPLORER_URL = "https://developers.facebook.com/tools/explorer/";

/** What the ingestion service's calls need. core-api checks the same list. */
export const REQUIRED_PERMISSIONS = ["instagram_basic", "instagram_manage_insights", "pages_read_engagement"];

export interface ExchangedToken {
    access_token: string;
    /** null when Meta did not say. */
    expires_at: string | null;
    /** null when the permissions could not be checked. */
    missing_permissions: string[] | null;
}

const META_HINT: Record<number, string> = {
    1: "App Secret ไม่ถูกต้อง หรือถูก reset ไปแล้ว ตรวจในส่วน Meta app ด้านล่าง",
    101: "App ID ไม่ถูกต้อง ตรวจในส่วน Meta app ด้านล่าง",
    190: "token ไม่ถูกต้องหรือหมดอายุแล้ว ออก token ใหม่ใน Graph API Explorer แล้วลองอีกครั้ง"
};

/** Why the exchange failed and what to do about it. */
export function exchangeError(error: unknown): string {
    const { message } = error as Error;
    const details = error instanceof AdminApiError ? (error.body as { details?: { code?: string; meta_code?: number | null } } | null)?.details : undefined;
    switch (details?.code) {
        case "meta_app_not_configured":
            return "ยังไม่ได้ตั้ง App ID หรือ App Secret ใส่ในส่วน Meta app ด้านล่างก่อน";
        case "meta_unavailable":
            return "ติดต่อ Meta ไม่ได้ ลองใหม่อีกครั้ง";
        case "meta_rejected": {
            const hint = META_HINT[details.meta_code ?? 0] ?? "ตรวจว่าเลือก app ใน Graph API Explorer ตรงกับ App ID ที่ตั้งไว้";
            return `${hint} (${message})`;
        }
        default:
            return message;
    }
}
