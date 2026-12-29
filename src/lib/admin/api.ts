"use client";

/** Browser-side helpers for the admin pages. Everything goes through /api/admin. */

/** The three stages Run all goes through. */
export type PipelineStep = "ingestion" | "filter" | "processing";
/** Every job with a run history. transit (station refresh), walking (walking times) and food (the food map) are never part of Run all. */
export type Step = PipelineStep | "transit" | "walking" | "food";
export const STEPS: Step[] = ["ingestion", "filter", "processing", "transit", "walking", "food"];
export const STEP_LABEL: Record<Step, string> = { ingestion: "Ingest", filter: "Filter", processing: "Process", transit: "Stations", walking: "Walking time", food: "Food" };

export interface Run {
    step: Step;
    id: string;
    status: string;
    open: boolean;
    stale: boolean;
    trigger: "cron" | "manual";
    triggered_by: string | null;
    started_at: string;
    finished_at: string | null;
    duration_ms: number;
    error: string | null;
    batch_id: string | null;
    /** walking only: osrm, or haversine for the straight-line estimate. */
    router?: string | null;
    counters: Record<string, number>;
}

/** Whether the ingestion service can use Instagram right now. */
export interface InstagramTokenStatus {
    /** unknown: not checked yet, or Instagram could not answer. */
    state: "ok" | "unusable" | "unknown";
    reason?: "missing" | "rejected" | "permission";
    code?: number;
    message?: string;
    since: string | null;
    checked_at: string | null;
}

export interface Summary {
    steps: { step: PipelineStep; latest: Run | null; open: Run | null; next_run: string | null }[];
    backlog: { awaiting_filter: number; awaiting_processing: number };
    /** Missing from a core-api older than the station refresh. */
    transit?: { latest: Run | null; open: Run | null; stations: number; refreshed_at: string | null; venues_pending: number };
    /** Missing from a core-api older than the walking time job. */
    walking?: { latest: Run | null; open: Run | null };
    /** Missing from a core-api older than the food map. */
    food?: { latest: Run | null; open: Run | null; sources: string[]; awaiting_posts: number; places_visible: number; places_to_review: number };
    run_all_in_progress: boolean | null;
    /** Missing or null from a core-api or ingestion service older than the token status. */
    instagram_token?: InstagramTokenStatus | null;
    ingestion_reachable: boolean;
    ingestion_error: string | null;
}

/** Right after a save the new token is being checked: poll fast until there is an answer. */
export const isTokenChecking = (summary: Summary) => summary.instagram_token?.state === "unknown" && !summary.instagram_token.checked_at;

export interface RunLog {
    id: string;
    at: string;
    level: "info" | "warn" | "error";
    context: string | null;
    message: string;
    data: unknown;
    error: string | null;
}

export interface LlmCall {
    id: string;
    step: Step;
    run_id: string;
    raw_post_id: string;
    provider: string;
    model: string;
    batch_id: string | null;
    custom_id: string | null;
    prompt_hash: string | null;
    request: unknown;
    response_raw: unknown;
    response_text: string | null;
    parsed: unknown;
    result: string;
    error: string | null;
    input_tokens: number | null;
    output_tokens: number | null;
    latency_ms: number | null;
    created_at: string;
    raw_post?: { caption: string | null; permalink: string };
}

export interface ConfigEntry {
    key: string;
    group: string;
    label: string;
    /** What the setting does, and something to know before changing it. */
    description?: string;
    note?: string | null;
    used_in?: { service: string; stage: string; file: string }[];
    type?: "text" | "number" | "duration" | "cron" | "url" | "boolean" | "select";
    options?: string[] | null;
    unit?: string | null;
    /** "restart" takes effect at the service's next boot. */
    apply?: "live" | "restart";
    allow_empty?: boolean;
    /** false when the running ingestion service is too old to know the key. */
    supported?: boolean;
    secret: boolean;
    source: "admin" | "env" | "default" | "unset" | null;
    value: string | null;
    /** The default: the .env value, or the one in code when .env has none. */
    env_source: "env" | "default" | "unset" | null;
    env_value: string | null;
    pending: boolean;
    updated_at: string | null;
    updated_by: string | null;
}

export interface ConfigGroup {
    id: string;
    label: string;
    description: string;
}

export interface ConfigAuditRow {
    id: string;
    key: string;
    action: string;
    actor: string | null;
    value_fingerprint: string | null;
    at: string;
}

export interface ConfigList {
    groups?: ConfigGroup[];
    keys: ConfigEntry[];
    /** null from an ingestion service that has nothing to report (older versions). */
    problems: string[] | null;
    ingestion_reachable: boolean;
    ingestion_error: string | null;
    encryption_ready: boolean;
}

export class AdminApiError extends Error {
    constructor(message: string, readonly status: number, readonly body: unknown) {
        super(message);
    }
}

export async function adminFetch<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
    const res = await fetch(`/api/admin/${path}`, {
        method: init?.method ?? "GET",
        headers: init?.body !== undefined ? { "content-type": "application/json" } : undefined,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
        cache: "no-store"
    });
    const body = await res.json().catch(() => null);
    if (res.status === 401 && typeof window !== "undefined") {
        window.location.assign(new URL("/admin/login", window.location.origin));
    }
    if (!res.ok) {
        throw new AdminApiError(body?.message ?? `Request failed (${res.status})`, res.status, body);
    }
    return body as T;
}
