"use client";

/** Browser-side helpers for the admin pages. Everything goes through /api/admin. */

export type Step = "ingestion" | "filter" | "processing";
export const STEPS: Step[] = ["ingestion", "filter", "processing"];
export const STEP_LABEL: Record<Step, string> = { ingestion: "Ingest", filter: "Filter", processing: "Process" };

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
    counters: Record<string, number>;
}

export interface Summary {
    steps: { step: Step; latest: Run | null; open: Run | null; next_run: string | null }[];
    backlog: { awaiting_filter: number; awaiting_processing: number };
    run_all_in_progress: boolean | null;
    ingestion_reachable: boolean;
    ingestion_error: string | null;
}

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
    secret: boolean;
    source: "admin" | "env" | "default" | "unset" | null;
    value: string | null;
    env_source: "env" | "default" | "unset" | null;
    env_value: string | null;
    pending: boolean;
    updated_at: string | null;
    updated_by: string | null;
}

export interface ConfigList {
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
