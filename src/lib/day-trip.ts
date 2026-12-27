import { useEffect, useState } from "react";
import { getMapConfig } from "@/lib/api";
import { EventSummary } from "@/lib/types";

let enabledRequest: Promise<boolean> | null = null;

/**
 * Whether an admin has Day Trip switched on (DAY_TRIP_ENABLED). null while
 * loading. Unknown counts as off, so nothing points to a feature that answers 503.
 */
export function useDayTripEnabled(): boolean | null {
    const [enabled, setEnabled] = useState<boolean | null>(null);
    useEffect(() => {
        let cancelled = false;
        enabledRequest ??= getMapConfig()
            .then((c) => c?.day_trip_enabled === true)
            .catch(() => {
                enabledRequest = null;
                return false;
            });
        enabledRequest.then((v) => !cancelled && setEnabled(v));
        return () => {
            cancelled = true;
        };
    }, []);
    return enabled;
}

/** Same limits as core-api. */
export const MAX_STOPS = 10;
export const MAX_DAYS_AHEAD = 90;

export interface TripPoint {
    lat: number;
    lng: number;
    label?: string;
}

export interface TripStopInput {
    event_id: string;
    stay_min?: number;
}

export interface TripInput {
    date: string;
    start: TripPoint;
    start_time: string;
    end?: TripPoint | null;
    end_time?: string | null;
    stops: TripStopInput[];
    order?: "optimize" | "as_given";
}

export interface StationRef {
    id: string;
    name: string;
    name_th: string | null;
    line: string;
}

export interface RailRoute {
    minutes: number;
    walk_to_station_min: number;
    ride_min: number;
    walk_from_station_min: number;
    legs: { line: string; from: StationRef; to: StationRef; stops: number }[];
}

export interface Travel {
    minutes: number;
    mode: "walk" | "rail";
    walk_min: number;
    walk_m: number;
    rail: RailRoute | null;
}

export interface PlannedStop {
    event: EventSummary;
    travel: Travel;
    arrive_at: string;
    wait_min: number;
    start_at: string;
    leave_at: string;
    stay_min: number;
    late_min: number;
    window: { opens: string; closes: string | null };
}

export type DropReason = "not_found" | "not_on_date" | "does_not_fit";

export interface TripWarning {
    code: "no_meal" | "late" | "long_walk" | "dropped";
    message: string;
    event_id?: string;
}

export interface TripPlan {
    date: string;
    order: "optimize" | "as_given";
    /** time: when to leave (may be later than the earliest the user gave, to skip waiting). */
    start: TripPoint & { time: string; earliest: string; at: string };
    end: TripPoint & { same_as_start: boolean; by: string | null };
    stops: PlannedStop[];
    return_travel: Travel;
    finish_at: string;
    finished_in_time: boolean;
    total_travel_min: number;
    dropped: { event_id: string; reason: DropReason }[];
    warnings: TripWarning[];
    router: "osrm" | "straight_line";
}

export interface Substitute {
    event: EventSummary;
    reason: "same_venue" | "similar";
    distance_m: number;
}

export interface AlternativePlan {
    label: "B" | "C";
    swaps: { replaced_event_id: string; event_id: string | null }[];
    input: TripInput;
    plan: TripPlan;
}

export interface SavedTrip {
    share_token: string;
    title: string | null;
    date: string;
    input: TripInput;
    plan: TripPlan;
    created_at: string;
    updated_at: string;
    /** Only in the answer to the first save. */
    edit_token?: string;
}

async function call<T>(path: string, init?: RequestInit & { editToken?: string }): Promise<T> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (init?.editToken) headers["x-edit-token"] = init.editToken;
    const res = await fetch(`/api/day-trips${path}`, { ...init, headers, cache: "no-store" });
    if (res.status === 204) return undefined as T;
    const body = await res.json().catch(() => null);
    if (!res.ok) {
        if (res.status === 503) throw new Error("ทริป 1 วันปิดให้บริการอยู่ตอนนี้");
        if (res.status === 429) throw new Error("ใช้งานถี่เกินไป ลองใหม่อีกครั้งในอีกสักครู่");
        if (res.status === 404) throw new Error("ไม่พบทริปนี้");
        throw new Error(body?.message ?? `ทำรายการไม่สำเร็จ (${res.status})`);
    }
    return body.data as T;
}

export const dayTripApi = {
    plan: (input: TripInput) => call<TripPlan>("/plan", { method: "POST", body: JSON.stringify(input) }),
    substitutes: (eventId: string, date: string, exclude: string[]) =>
        call<Substitute[]>(`/substitutes/${eventId}?date=${date}&exclude=${exclude.join(",")}`),
    alternatives: (input: TripInput, unavailable: string[]) =>
        call<{ plans: AlternativePlan[] }>("/alternatives", {
            method: "POST",
            body: JSON.stringify({ input, unavailable_event_ids: unavailable })
        }),
    save: (title: string | null, input: TripInput) =>
        call<SavedTrip>("", { method: "POST", body: JSON.stringify({ title, input }) }),
    get: (token: string) => call<SavedTrip>(`/${token}`),
    update: (token: string, editToken: string, title: string | null, input: TripInput) =>
        call<SavedTrip>(`/${token}`, { method: "PUT", body: JSON.stringify({ title, input }), editToken }),
    remove: (token: string, editToken: string) => call<void>(`/${token}`, { method: "DELETE", editToken })
};

/* Kept in this browser only: the trip being planned, and edit tokens of trips saved here. */
const DRAFT_KEY = "naidee.dayTrip.draft";
const EDIT_TOKENS_KEY = "naidee.dayTrip.editTokens";

export interface TripDraft {
    title: string;
    input: Partial<TripInput> & { stops: TripStopInput[] };
    /** When editing a saved trip. */
    shareToken?: string;
}

function read<T>(key: string): T | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
    } catch {
        return null;
    }
}

function write(key: string, value: unknown) {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Private mode or full storage: the trip still works, it just is not remembered.
    }
}

export const tripStorage = {
    draft: () => read<TripDraft>(DRAFT_KEY),
    saveDraft: (draft: TripDraft) => write(DRAFT_KEY, draft),
    clearDraft: () => {
        try {
            window.localStorage.removeItem(DRAFT_KEY);
        } catch {}
    },
    /** Adds an event to the draft from anywhere on the site. false when it is full. */
    addStop(eventId: string): "added" | "already" | "full" {
        const draft = read<TripDraft>(DRAFT_KEY) ?? { title: "", input: { stops: [] } };
        if (draft.input.stops.some((s) => s.event_id === eventId)) return "already";
        if (draft.input.stops.length >= MAX_STOPS) return "full";
        draft.input.stops.push({ event_id: eventId });
        write(DRAFT_KEY, draft);
        return "added";
    },
    hasStop: (eventId: string) => !!read<TripDraft>(DRAFT_KEY)?.input.stops.some((s) => s.event_id === eventId),
    editToken: (shareToken: string) => read<Record<string, string>>(EDIT_TOKENS_KEY)?.[shareToken] ?? null,
    saveEditToken(shareToken: string, editToken: string) {
        write(EDIT_TOKENS_KEY, { ...(read<Record<string, string>>(EDIT_TOKENS_KEY) ?? {}), [shareToken]: editToken });
    },
    forgetEditToken(shareToken: string) {
        const all = read<Record<string, string>>(EDIT_TOKENS_KEY) ?? {};
        delete all[shareToken];
        write(EDIT_TOKENS_KEY, all);
    }
};

/* Bangkok time helpers: the trip day and clock are always Bangkok (UTC+7, no DST). */
const BKK_MS = 7 * 3600_000;

export function bangkokToday(now = new Date()): string {
    return new Date(now.getTime() + BKK_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
    return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Start and end instant of a Bangkok day, for listing that day's events. */
export function bangkokDayRange(date: string): { from: string; to: string } {
    const start = Date.parse(`${date}T00:00:00Z`) - BKK_MS;
    return { from: new Date(start).toISOString(), to: new Date(start + 86_400_000 - 1).toISOString() };
}

/** "HH:MM" in Bangkok. */
export function clock(iso: string): string {
    return new Date(Date.parse(iso) + BKK_MS).toISOString().slice(11, 16);
}

/** Is the event on that Bangkok day at all (any part of it)? */
export function eventOnDate(event: EventSummary, date: string): boolean {
    if (!event.start_at) return false;
    const { from, to } = bangkokDayRange(date);
    const start = Date.parse(event.start_at);
    const end = event.end_at ? Date.parse(event.end_at) : start;
    return start <= Date.parse(to) && end >= Date.parse(from);
}

export function thaiDate(date: string): string {
    return new Intl.DateTimeFormat("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${date}T00:00:00Z`)
    );
}

export function stationLabel(s: StationRef): string {
    return s.name_th ?? s.name;
}

/** "BTS Sukhumvit Line" to "BTS สุขุมวิท" style short names where known. */
export function lineShort(line: string): string {
    return line.replace(/ Line$/, "");
}

export function describeTravel(t: Travel): string {
    if (t.minutes === 0) return "อยู่ที่เดิม";
    if (t.mode === "walk" || !t.rail) return `เดิน ${t.walk_min} นาที`;
    const legs = t.rail.legs.map((l) => `${lineShort(l.line)} ${stationLabel(l.from)} → ${stationLabel(l.to)}`).join(", ");
    return `${legs} · รวม ${t.minutes} นาที`;
}

export const STAY_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240];
