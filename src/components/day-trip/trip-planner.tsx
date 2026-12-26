"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowDownIcon,
    ArrowUpIcon,
    ChevronLeftIcon,
    CrosshairIcon,
    Loader2Icon,
    LocateIcon,
    RefreshCwIcon,
    Share2Icon,
    Trash2Icon,
    XIcon
} from "lucide-react";
import { listEvents } from "@/lib/api";
import { EventSummary } from "@/lib/types";
import {
    addDays,
    bangkokDayRange,
    bangkokToday,
    clock,
    dayTripApi,
    eventOnDate,
    MAX_DAYS_AHEAD,
    MAX_STOPS,
    STAY_OPTIONS,
    thaiDate,
    tripStorage,
    type AlternativePlan,
    type Substitute,
    type TripInput,
    type TripPlan,
    type TripPoint,
    type TripStopInput
} from "@/lib/day-trip";
import { Button } from "@/components/ui/button";
import { EventDetailOverlay } from "@/components/event-detail-overlay";
import { TripTimeline } from "@/components/day-trip/trip-timeline";
import { EventRow } from "@/components/day-trip/event-row";

const TripMap = dynamic(() => import("@/components/day-trip/trip-map"), { ssr: false });

type Picking = "start" | "end" | null;

/** 10:00, or for today the next quarter hour if that is later. */
function defaultStartTime(date: string): string {
    if (date !== bangkokToday()) return "10:00";
    const now = new Date(Date.now() + 7 * 3600_000);
    const minutes = Math.max(10 * 60, Math.ceil((now.getUTCHours() * 60 + now.getUTCMinutes() + 1) / 15) * 15);
    if (minutes >= 23 * 60 + 45) return "23:45";
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

const sectionTitle = "mb-2 text-[13px] font-bold uppercase tracking-wide text-muted-foreground";
const inputClass = "h-10 rounded-xl border bg-background px-3 text-[14px]";

export function TripPlanner({ editShareToken }: { editShareToken?: string }) {
    const router = useRouter();
    const today = bangkokToday();

    const [loaded, setLoaded] = useState(false);
    const [title, setTitle] = useState("");
    const [date, setDate] = useState(today);
    const [startTime, setStartTime] = useState(defaultStartTime(today));
    const [endTime, setEndTime] = useState("");
    const [start, setStart] = useState<TripPoint | null>(null);
    const [end, setEnd] = useState<TripPoint | null>(null);
    const [endSameAsStart, setEndSameAsStart] = useState(true);
    const [stops, setStops] = useState<TripStopInput[]>([]);
    const [keepOrder, setKeepOrder] = useState(false);
    const [shareToken, setShareToken] = useState<string | undefined>(editShareToken);

    const [picking, setPicking] = useState<Picking>(null);
    const [locating, setLocating] = useState(false);
    const [events, setEvents] = useState<EventSummary[]>([]);
    const [knownEvents, setKnownEvents] = useState<Map<string, EventSummary>>(new Map());
    const [eventsDate, setEventsDate] = useState<string | null>(null);
    const [venueFilter, setVenueFilter] = useState<string | null>(null);
    const [query, setQuery] = useState("");

    /** The plan and the request it answers: a plan for an older request is not shown. */
    const [planned, setPlanned] = useState<{ key: string; plan: TripPlan } | null>(null);
    const [planning, setPlanning] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const [cantGo, setCantGo] = useState<{ eventId: string; subs: Substitute[] | null } | null>(null);
    const [alternatives, setAlternatives] = useState<AlternativePlan[] | null>(null);
    const [altLoading, setAltLoading] = useState(false);
    const [detailId, setDetailId] = useState<string | null>(null);

    // Restore: a saved trip being edited, else this browser's draft.
    useEffect(() => {
        let cancelled = false;
        function apply(input: Partial<TripInput> & { stops: TripStopInput[] }, t: string) {
            if (input.date && input.date >= today) {
                setDate(input.date);
                setStartTime(input.start_time ?? defaultStartTime(input.date));
            }
            if (input.start) setStart(input.start);
            if (input.end) {
                setEnd(input.end);
                setEndSameAsStart(false);
            }
            setEndTime(input.end_time ?? "");
            setStops(input.stops.slice(0, MAX_STOPS));
            setKeepOrder(input.order === "as_given");
            setTitle(t);
        }
        (async () => {
            if (editShareToken) {
                try {
                    const trip = await dayTripApi.get(editShareToken);
                    if (!cancelled) apply(trip.input, trip.title ?? "");
                } catch (e) {
                    if (!cancelled) setError(e instanceof Error ? e.message : "โหลดทริปไม่สำเร็จ");
                }
            } else {
                const draft = tripStorage.draft();
                if (draft) apply(draft.input, draft.title);
            }
            if (!cancelled) setLoaded(true);
        })();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editShareToken]);

    function buildInput(withStops: TripStopInput[]): TripInput | null {
        if (!start || withStops.length === 0) return null;
        return {
            date,
            start,
            start_time: startTime,
            end: endSameAsStart ? null : end,
            end_time: endTime || null,
            stops: withStops,
            order: keepOrder ? "as_given" : "optimize"
        };
    }
    const input = buildInput(stops);
    const inputKey = JSON.stringify(input);
    const plan = planned && planned.key === inputKey ? planned.plan : null;

    // Remember the draft (not while editing a saved trip: that lives on the server).
    useEffect(() => {
        if (!loaded || shareToken) return;
        tripStorage.saveDraft({
            title,
            input: { date, start: start ?? undefined, start_time: startTime, end: endSameAsStart ? null : end, end_time: endTime || null, stops, order: keepOrder ? "as_given" : "optimize" }
        });
    }, [loaded, shareToken, title, date, start, startTime, end, endSameAsStart, endTime, stops, keepOrder]);

    // Events on the chosen day.
    useEffect(() => {
        let cancelled = false;
        const range = bangkokDayRange(date);
        // Long-running events start before the day, so look back.
        listEvents({ from: new Date(Date.parse(range.from) - 120 * 86_400_000).toISOString(), to: range.to })
            .then((data) => {
                if (cancelled) return;
                setEvents(data.filter((e) => eventOnDate(e, date) && e.venue?.lat != null));
                remember(data);
            })
            .catch(() => !cancelled && setEvents([]))
            .finally(() => !cancelled && setEventsDate(date));
        return () => {
            cancelled = true;
        };
    }, [date]);

    const eventsLoading = eventsDate !== date;

    const stopIds = useMemo(() => new Set(stops.map((s) => s.event_id)), [stops]);
    const selectedVenueIds = useMemo(
        () => new Set(stops.map((s) => knownEvents.get(s.event_id)?.venue?.id).filter(Boolean) as string[]),
        [stops, knownEvents]
    );

    const listed = useMemo(() => {
        const q = query.trim().toLowerCase();
        return events.filter(
            (e) =>
                (!venueFilter || e.venue?.id === venueFilter) &&
                (!q || `${e.title ?? ""} ${e.venue?.name ?? ""}`.toLowerCase().includes(q))
        );
    }, [events, venueFilter, query]);

    function remember(list: EventSummary[]) {
        setKnownEvents((prev) => {
            const next = new Map(prev);
            for (const e of list) next.set(e.id, e);
            return next;
        });
    }

    function toggleStop(eventId: string) {
        setStops((prev) =>
            prev.some((s) => s.event_id === eventId)
                ? prev.filter((s) => s.event_id !== eventId)
                : prev.length >= MAX_STOPS
                  ? prev
                  : [...prev, { event_id: eventId }]
        );
    }

    function moveStop(index: number, delta: number) {
        setStops((prev) => {
            const next = [...prev];
            const target = index + delta;
            if (target < 0 || target >= next.length) return prev;
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    }

    function locate() {
        if (!navigator.geolocation) {
            setError("เบราว์เซอร์นี้หาตำแหน่งไม่ได้ แตะแผนที่เพื่อเลือกจุดแทน");
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setStart({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "ตำแหน่งของฉัน" });
                setLocating(false);
            },
            () => {
                setLocating(false);
                setError("หาตำแหน่งไม่ได้ แตะแผนที่เพื่อเลือกจุดเริ่มต้นแทน");
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    }

    function handlePick(p: TripPoint) {
        if (picking === "start") setStart({ ...p, label: "จุดที่เลือกบนแผนที่" });
        if (picking === "end") {
            setEnd({ ...p, label: "จุดที่เลือกบนแผนที่" });
            setEndSameAsStart(false);
        }
        setPicking(null);
    }

    async function makePlan(next: TripInput | null = input) {
        if (!next) return;
        setPlanning(true);
        setError(null);
        setCantGo(null);
        setAlternatives(null);
        try {
            const result = await dayTripApi.plan(next);
            remember(result.stops.map((s) => s.event));
            setPlanned({ key: JSON.stringify(next), plan: result });
        } catch (e) {
            setError(e instanceof Error ? e.message : "จัดทริปไม่สำเร็จ");
        } finally {
            setPlanning(false);
        }
    }

    async function openCantGo(eventId: string) {
        setAlternatives(null);
        setCantGo({ eventId, subs: null });
        try {
            const subs = await dayTripApi.substitutes(eventId, date, [...stopIds]);
            setCantGo({ eventId, subs });
        } catch (e) {
            setError(e instanceof Error ? e.message : "หาจุดแทนไม่สำเร็จ");
            setCantGo(null);
        }
    }

    /** Swap or remove a stop from the timeline, then plan again straight away. */
    function replaceStop(oldId: string, newId: string | null) {
        const next = newId === null ? stops.filter((s) => s.event_id !== oldId) : stops.map((s) => (s.event_id === oldId ? { event_id: newId } : s));
        setStops(next);
        void makePlan(buildInput(next));
    }

    async function loadAlternatives(eventId: string) {
        if (!input) return;
        setAltLoading(true);
        try {
            const { plans } = await dayTripApi.alternatives(input, [eventId]);
            setAlternatives(plans);
        } catch (e) {
            setError(e instanceof Error ? e.message : "ทำ Plan B/C ไม่สำเร็จ");
        } finally {
            setAltLoading(false);
        }
    }

    function applyAlternative(alt: AlternativePlan) {
        remember(alt.plan.stops.map((s) => s.event));
        setStops(alt.input.stops);
        const next = buildInput(alt.input.stops);
        if (next) setPlanned({ key: JSON.stringify(next), plan: alt.plan });
        setCantGo(null);
        setAlternatives(null);
    }

    async function save() {
        if (!input) return;
        setSaving(true);
        setError(null);
        try {
            const editToken = shareToken ? tripStorage.editToken(shareToken) : null;
            if (shareToken && editToken) {
                await dayTripApi.update(shareToken, editToken, title.trim() || null, input);
                router.push(`/trip/${shareToken}`);
            } else {
                const saved = await dayTripApi.save(title.trim() || null, input);
                if (saved.edit_token) tripStorage.saveEditToken(saved.share_token, saved.edit_token);
                tripStorage.clearDraft();
                setShareToken(saved.share_token);
                router.push(`/trip/${saved.share_token}?saved=1`);
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
        } finally {
            setSaving(false);
        }
    }

    const route = plan
        ? plan.stops.map((s) => ({ lat: s.event.venue!.lat!, lng: s.event.venue!.lng! }))
        : [];
    const mapEvents = plan ? plan.stops.map((s) => s.event) : events;
    const fitKey = plan ? `plan-${plan.stops.map((s) => s.event.id).join(",")}` : `day-${date}-${events.length}`;
    const missingOnDay = stops.filter((s) => !events.some((e) => e.id === s.event_id));

    const panel = plan ? (
        <div className="flex flex-col gap-4 p-4">
            <div className="flex items-center justify-between">
                <button type="button" onClick={() => setPlanned(null)} className="flex items-center gap-1 text-[14px] font-semibold">
                    <ChevronLeftIcon className="size-4" /> แก้ไขทริป
                </button>
                <span className="text-[13px] text-muted-foreground">{thaiDate(date)}</span>
            </div>
            <TripTimeline plan={plan} onCantGo={openCantGo} onOpenEvent={setDetailId} />

            {cantGo && (
                <div className="rounded-2xl border p-3" style={{ borderColor: "var(--naidee-orange-200)", background: "var(--naidee-orange-50)" }}>
                    <div className="mb-1 flex items-center justify-between">
                        <div className="text-[14px] font-bold">
                            ไปไม่ได้: {plan.stops.find((s) => s.event.id === cantGo.eventId)?.event.title ?? "งานนี้"}
                        </div>
                        <button type="button" onClick={() => setCantGo(null)} aria-label="ปิด">
                            <XIcon className="size-4" />
                        </button>
                    </div>
                    {cantGo.subs === null ? (
                        <div className="flex items-center gap-2 py-3 text-[13px] text-muted-foreground">
                            <Loader2Icon className="size-4 animate-spin" /> กำลังหาจุดแทน
                        </div>
                    ) : cantGo.subs.length === 0 ? (
                        <p className="py-2 text-[13px] text-muted-foreground">ไม่เจองานที่คล้ายกันในวันนั้น</p>
                    ) : (
                        <div className="divide-y">
                            {cantGo.subs.slice(0, 5).map((s) => (
                                <EventRow
                                    key={s.event.id}
                                    event={s.event}
                                    added={false}
                                    onToggle={() => {
                                        remember([s.event]);
                                        replaceStop(cantGo.eventId, s.event.id);
                                    }}
                                    onOpen={() => setDetailId(s.event.id)}
                                    note={s.reason === "same_venue" ? "ที่เดียวกัน" : `คล้ายกัน · ห่าง ${(s.distance_m / 1000).toFixed(1)} กม.`}
                                />
                            ))}
                        </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                        <Button variant="secondary" className="rounded-full" disabled={altLoading} onClick={() => loadAlternatives(cantGo.eventId)}>
                            {altLoading ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />} ขอ Plan B/C
                        </Button>
                        <Button variant="ghost" className="rounded-full" onClick={() => replaceStop(cantGo.eventId, null)}>
                            <Trash2Icon /> เอาออกจากทริป
                        </Button>
                    </div>
                    {alternatives && (
                        <div className="mt-3 flex flex-col gap-2">
                            {alternatives.length === 0 && <p className="text-[13px] text-muted-foreground">ไม่มีแผนสำรอง</p>}
                            {alternatives.map((alt) => (
                                <div key={alt.label} className="rounded-xl bg-background p-3">
                                    <div className="flex items-center justify-between">
                                        <div className="text-[14px] font-bold">Plan {alt.label}</div>
                                        <Button size="sm" className="rounded-full" onClick={() => applyAlternative(alt)}>
                                            ใช้แผนนี้
                                        </Button>
                                    </div>
                                    <ol className="mt-1 list-decimal pl-5 text-[13px]">
                                        {alt.plan.stops.map((s) => (
                                            <li key={s.event.id}>
                                                {s.event.title} <span className="text-muted-foreground">· {clock(s.start_at)}</span>
                                            </li>
                                        ))}
                                    </ol>
                                    {alt.plan.dropped.length > 0 && (
                                        <p className="mt-1 text-[12px] text-muted-foreground">ตัดออก {alt.plan.dropped.length} จุดที่จัดเวลาไม่ได้</p>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <label className="flex flex-col gap-1">
                <span className={sectionTitle}>ชื่อทริป</span>
                <input className={inputClass} value={title} maxLength={120} placeholder="เช่น เที่ยวสยามวันเสาร์" onChange={(e) => setTitle(e.target.value)} />
            </label>
            <Button className="h-12 rounded-full text-[15px]" disabled={saving} onClick={save}>
                {saving ? <Loader2Icon className="animate-spin" /> : <Share2Icon />} {shareToken ? "บันทึกการแก้ไข" : "บันทึกและแชร์"}
            </Button>
        </div>
    ) : (
        <div className="flex flex-col gap-5 p-4">
            <section>
                <div className={sectionTitle}>วันและเวลา</div>
                <div className="grid grid-cols-2 gap-2">
                    <label className="col-span-2 flex flex-col gap-1 text-[12px] text-muted-foreground">
                        วันที่
                        <input
                            type="date"
                            className={inputClass}
                            value={date}
                            min={today}
                            max={addDays(today, MAX_DAYS_AHEAD)}
                            onChange={(e) => {
                                if (!e.target.value) return;
                                if (startTime === defaultStartTime(date)) setStartTime(defaultStartTime(e.target.value));
                                setDate(e.target.value);
                            }}
                        />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                        ออกเดินทาง
                        <input type="time" className={inputClass} value={startTime} onChange={(e) => e.target.value && setStartTime(e.target.value)} />
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                        ต้องถึงจุดจบก่อน (ไม่บังคับ)
                        <input type="time" className={inputClass} value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                    </label>
                </div>
            </section>

            <section>
                <div className={sectionTitle}>จุดเริ่มและจุดจบ</div>
                <div className="flex flex-col gap-2 text-[14px]">
                    <div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
                        <span className="min-w-0 truncate">
                            <b className="mr-1" style={{ color: "#16A34A" }}>เริ่ม</b>
                            {start ? start.label ?? "จุดที่เลือก" : "ยังไม่ได้เลือก"}
                        </span>
                        <div className="flex shrink-0 gap-1">
                            <Button size="sm" variant="secondary" className="rounded-full" onClick={locate} disabled={locating}>
                                {locating ? <Loader2Icon className="animate-spin" /> : <LocateIcon />} ตำแหน่งฉัน
                            </Button>
                            <Button size="sm" variant={picking === "start" ? "default" : "secondary"} className="rounded-full" onClick={() => setPicking(picking === "start" ? null : "start")}>
                                <CrosshairIcon /> แตะแผนที่
                            </Button>
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
                        <span className="min-w-0 truncate">
                            <b className="mr-1">จบ</b>
                            {endSameAsStart ? "กลับจุดเริ่ม" : end ? end.label ?? "จุดที่เลือก" : "ยังไม่ได้เลือก"}
                        </span>
                        <div className="flex shrink-0 gap-1">
                            <Button size="sm" variant={endSameAsStart ? "default" : "secondary"} className="rounded-full" onClick={() => setEndSameAsStart(true)}>
                                จุดเริ่ม
                            </Button>
                            <Button size="sm" variant={picking === "end" ? "default" : "secondary"} className="rounded-full" onClick={() => setPicking(picking === "end" ? null : "end")}>
                                <CrosshairIcon /> แตะแผนที่
                            </Button>
                        </div>
                    </div>
                    {picking && (
                        <p className="text-[13px] font-semibold" style={{ color: "var(--primary)" }}>
                            แตะบนแผนที่เพื่อเลือก{picking === "start" ? "จุดเริ่ม" : "จุดจบ"}
                        </p>
                    )}
                </div>
            </section>

            <section>
                <div className="mb-2 flex items-center justify-between">
                    <div className={sectionTitle + " mb-0"}>
                        จุดแวะ {stops.length}/{MAX_STOPS}
                    </div>
                    {stops.length > 1 && (
                        <label className="flex items-center gap-1.5 text-[13px]">
                            <input type="checkbox" checked={keepOrder} onChange={(e) => setKeepOrder(e.target.checked)} />
                            ไปตามลำดับนี้
                        </label>
                    )}
                </div>
                {stops.length === 0 ? (
                    <p className="text-[13px] text-muted-foreground">กด + ที่งานด้านล่าง หรือแตะหมุดบนแผนที่ เพื่อเพิ่มจุดแวะ</p>
                ) : (
                    <div className="flex flex-col gap-1.5">
                        {stops.map((s, i) => {
                            const ev = knownEvents.get(s.event_id);
                            const offDay = missingOnDay.includes(s) && !eventsLoading;
                            return (
                                <div key={s.event_id} className="flex items-center gap-2 rounded-xl border px-2 py-1.5">
                                    <span className="w-5 text-center text-[13px] font-bold" style={{ color: "var(--primary)" }}>
                                        {i + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate text-[14px] font-semibold">{ev?.title ?? `งาน #${s.event_id}`}</div>
                                        {offDay && <div className="text-[12px]" style={{ color: "var(--naidee-orange-700)" }}>ไม่มีจัดในวันที่เลือก</div>}
                                    </div>
                                    <select
                                        aria-label="เวลาอยู่"
                                        className="h-8 rounded-lg border bg-background px-1 text-[12px]"
                                        value={s.stay_min ?? ""}
                                        onChange={(e) =>
                                            setStops((prev) => prev.map((p) => (p.event_id === s.event_id ? { ...p, stay_min: e.target.value ? Number(e.target.value) : undefined } : p)))
                                        }
                                    >
                                        <option value="">อยู่: อัตโนมัติ</option>
                                        {STAY_OPTIONS.map((m) => (
                                            <option key={m} value={m}>
                                                อยู่ {m >= 60 ? `${m / 60} ชม.` : `${m} นาที`}
                                            </option>
                                        ))}
                                    </select>
                                    {keepOrder && (
                                        <div className="flex flex-col">
                                            <button type="button" aria-label="เลื่อนขึ้น" onClick={() => moveStop(i, -1)}>
                                                <ArrowUpIcon className="size-3.5" />
                                            </button>
                                            <button type="button" aria-label="เลื่อนลง" onClick={() => moveStop(i, 1)}>
                                                <ArrowDownIcon className="size-3.5" />
                                            </button>
                                        </div>
                                    )}
                                    <button type="button" aria-label="เอาออก" onClick={() => toggleStop(s.event_id)}>
                                        <XIcon className="size-4 text-muted-foreground" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <Button className="h-12 rounded-full text-[15px]" disabled={!input || planning} onClick={() => makePlan()}>
                {planning && <Loader2Icon className="animate-spin" />}
                {!start ? "เลือกจุดเริ่มก่อน" : stops.length === 0 ? "เพิ่มจุดแวะอย่างน้อย 1 จุด" : "จัดทริป"}
            </Button>

            <section>
                <div className="mb-2 flex items-center justify-between">
                    <div className={sectionTitle + " mb-0"}>งานในวันที่เลือก ({events.length})</div>
                    {venueFilter && (
                        <button type="button" className="text-[13px] font-semibold" style={{ color: "var(--primary)" }} onClick={() => setVenueFilter(null)}>
                            ดูทั้งหมด
                        </button>
                    )}
                </div>
                <input className={inputClass + " mb-1 w-full"} placeholder="ค้นหางานหรือสถานที่" value={query} onChange={(e) => setQuery(e.target.value)} />
                {eventsLoading ? (
                    <div className="flex items-center gap-2 py-4 text-[13px] text-muted-foreground">
                        <Loader2Icon className="size-4 animate-spin" /> กำลังโหลด
                    </div>
                ) : listed.length === 0 ? (
                    <p className="py-4 text-[13px] text-muted-foreground">ไม่มีงานในวันนี้</p>
                ) : (
                    <div className="divide-y">
                        {listed.map((e) => (
                            <EventRow
                                key={e.id}
                                event={e}
                                added={stopIds.has(e.id)}
                                disabled={stops.length >= MAX_STOPS}
                                onToggle={() => toggleStop(e.id)}
                                onOpen={() => setDetailId(e.id)}
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );

    return (
        <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-background lg:flex-row">
            <div className="relative h-[40dvh] shrink-0 lg:h-full lg:flex-1">
                <TripMap
                    events={mapEvents}
                    route={route}
                    start={start}
                    end={endSameAsStart ? null : end}
                    selectedVenueIds={selectedVenueIds}
                    picking={picking !== null}
                    onPick={handlePick}
                    onSelectVenue={(id) => {
                        if (plan) return;
                        setVenueFilter(id);
                        setQuery("");
                    }}
                    fitKey={fitKey}
                />
                <Link
                    href="/"
                    aria-label="กลับหน้าแรก"
                    className="absolute top-3 left-3 z-[500] flex h-10 items-center gap-1 rounded-full bg-white px-3 text-[14px] font-semibold shadow-[var(--shadow-float)]"
                >
                    <ChevronLeftIcon className="size-4" /> ไหนดี
                </Link>
            </div>
            <div className="flex min-h-0 flex-1 flex-col lg:w-[420px] lg:flex-none" style={{ boxShadow: "-8px 0 24px rgba(154,52,18,.08)" }}>
                <div className="border-b px-4 py-3">
                    <h1 className="text-[18px] font-bold">{shareToken ? "แก้ไขทริป" : "วางแผนทริป 1 วัน"}</h1>
                    <p className="text-[13px] text-muted-foreground">เลือกงานที่อยากไป แล้วให้ระบบจัดลำดับและเวลาเดินทางด้วย BTS/MRT และเดิน</p>
                </div>
                {error && (
                    <div className="mx-4 mt-3 flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-[13px]" style={{ background: "var(--naidee-orange-100)" }}>
                        <span>{error}</span>
                        <button type="button" onClick={() => setError(null)} aria-label="ปิด">
                            <XIcon className="size-4" />
                        </button>
                    </div>
                )}
                <div className="min-h-0 flex-1 overflow-y-auto">{panel}</div>
            </div>
            {detailId && <EventDetailOverlay eventId={detailId} onClose={() => setDetailId(null)} />}
        </main>
    );
}
