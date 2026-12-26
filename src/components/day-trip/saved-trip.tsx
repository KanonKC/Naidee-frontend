"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronLeftIcon, CopyIcon, Loader2Icon, PencilIcon, RefreshCwIcon, Share2Icon, Trash2Icon } from "lucide-react";
import { dayTripApi, thaiDate, tripStorage, bangkokToday, type SavedTrip, type TripPlan } from "@/lib/day-trip";
import { Button } from "@/components/ui/button";
import { TripTimeline } from "@/components/day-trip/trip-timeline";
import { EventDetailOverlay } from "@/components/event-detail-overlay";

const TripMap = dynamic(() => import("@/components/day-trip/trip-map"), { ssr: false });

export function SavedTripView({ token }: { token: string }) {
    const router = useRouter();
    const [trip, setTrip] = useState<SavedTrip | null>(null);
    const [plan, setPlan] = useState<TripPlan | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [editToken, setEditToken] = useState<string | null>(null);
    const [justSaved, setJustSaved] = useState(false);
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState<"refresh" | "delete" | null>(null);
    const [detailId, setDetailId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        dayTripApi
            .get(token)
            .then((t) => {
                if (cancelled) return;
                setTrip(t);
                setPlan(t.plan);
                setEditToken(tripStorage.editToken(token));
                setJustSaved(new URLSearchParams(window.location.search).has("saved"));
            })
            .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "โหลดทริปไม่สำเร็จ"));
        return () => {
            cancelled = true;
        };
    }, [token]);

    const link = typeof window !== "undefined" ? `${window.location.origin}/trip/${token}` : "";

    async function share() {
        const title = trip?.title || "ทริป 1 วันจากไหนดี";
        if (navigator.share) {
            try {
                await navigator.share({ title, url: link });
                return;
            } catch {
                // Cancelled or unsupported: fall back to copying.
            }
        }
        await copy();
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError("คัดลอกลิงก์ไม่สำเร็จ");
        }
    }

    async function refresh() {
        if (!trip) return;
        setBusy("refresh");
        setError(null);
        try {
            setPlan(await dayTripApi.plan(trip.input));
        } catch (e) {
            setError(e instanceof Error ? e.message : "คำนวณใหม่ไม่สำเร็จ");
        } finally {
            setBusy(null);
        }
    }

    async function remove() {
        if (!editToken || !window.confirm("ลบทริปนี้? ลิงก์ที่แชร์ไปจะเปิดไม่ได้อีก")) return;
        setBusy("delete");
        try {
            await dayTripApi.remove(token, editToken);
            tripStorage.forgetEditToken(token);
            router.push("/trip");
        } catch (e) {
            setError(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
            setBusy(null);
        }
    }

    if (error && !trip) {
        return (
            <main className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-[15px]">{error}</p>
                <Link href="/trip" className="text-[14px] font-semibold" style={{ color: "var(--primary)" }}>
                    วางแผนทริปใหม่
                </Link>
            </main>
        );
    }
    if (!trip || !plan) {
        return (
            <main className="flex h-dvh items-center justify-center">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            </main>
        );
    }

    const past = trip.date < bangkokToday();
    const route = plan.stops.map((s) => ({ lat: s.event.venue!.lat!, lng: s.event.venue!.lng! }));

    return (
        <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-background lg:flex-row">
            <div className="relative h-[40dvh] shrink-0 lg:h-full lg:flex-1">
                <TripMap
                    events={plan.stops.map((s) => s.event)}
                    route={route}
                    start={plan.start}
                    end={plan.end.same_as_start ? null : plan.end}
                    selectedVenueIds={new Set()}
                    picking={false}
                    onPick={() => {}}
                    onSelectVenue={() => {}}
                    fitKey={`saved-${plan.stops.map((s) => s.event.id).join(",")}`}
                />
                <Link
                    href="/"
                    className="absolute top-3 left-3 z-[500] flex h-10 items-center gap-1 rounded-full bg-white px-3 text-[14px] font-semibold shadow-[var(--shadow-float)]"
                >
                    <ChevronLeftIcon className="size-4" /> ไหนดี
                </Link>
            </div>
            <div className="flex min-h-0 flex-1 flex-col lg:w-[420px] lg:flex-none" style={{ boxShadow: "-8px 0 24px rgba(154,52,18,.08)" }}>
                <div className="border-b px-4 py-3">
                    <h1 className="text-[18px] font-bold">{trip.title || "ทริป 1 วัน"}</h1>
                    <p className="text-[13px] text-muted-foreground">
                        {thaiDate(trip.date)} · {plan.stops.length} จุด
                    </p>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <div className="flex flex-col gap-4 p-4">
                        {justSaved && (
                            <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]" style={{ background: "var(--naidee-orange-50)" }}>
                                <CheckIcon className="size-4" style={{ color: "var(--primary)" }} /> บันทึกแล้ว ส่งลิงก์นี้ให้เพื่อนได้เลย คนที่มีลิงก์ดูได้แต่แก้ไม่ได้
                            </div>
                        )}
                        {error && (
                            <div className="rounded-xl px-3 py-2 text-[13px]" style={{ background: "var(--naidee-orange-100)" }}>
                                {error}
                            </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                            <Button className="rounded-full" onClick={share}>
                                <Share2Icon /> แชร์
                            </Button>
                            <Button variant="secondary" className="rounded-full" onClick={copy}>
                                {copied ? <CheckIcon /> : <CopyIcon />} {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
                            </Button>
                            {!past && (
                                <Button variant="secondary" className="rounded-full" onClick={refresh} disabled={busy !== null}>
                                    {busy === "refresh" ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />} คำนวณใหม่
                                </Button>
                            )}
                            {editToken && !past && (
                                <Button variant="secondary" className="rounded-full" onClick={() => router.push(`/trip/${token}/edit`)}>
                                    <PencilIcon /> แก้ไข
                                </Button>
                            )}
                            {editToken && (
                                <Button variant="ghost" className="rounded-full" onClick={remove} disabled={busy !== null}>
                                    {busy === "delete" ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />} ลบ
                                </Button>
                            )}
                        </div>
                        {past && <p className="text-[13px] text-muted-foreground">ทริปนี้ผ่านไปแล้ว</p>}
                        <TripTimeline plan={plan} onOpenEvent={setDetailId} />
                        <Link href="/trip" className="text-center text-[14px] font-semibold" style={{ color: "var(--primary)" }}>
                            วางแผนทริปของฉันเอง
                        </Link>
                    </div>
                </div>
            </div>
            {detailId && <EventDetailOverlay eventId={detailId} onClose={() => setDetailId(null)} />}
        </main>
    );
}
