"use client";

import { AlertTriangleIcon, ClockIcon, FootprintsIcon, MapPinIcon, TrainFrontIcon, XCircleIcon } from "lucide-react";
import { categoryColorVar, categoryLabel, primaryCategory } from "@/lib/categories";
import { clock, describeTravel, lineShort, stationLabel, type TripPlan, type Travel } from "@/lib/day-trip";

function TravelRow({ travel }: { travel: Travel }) {
    if (travel.minutes === 0) return null;
    const rail = travel.mode === "rail" && travel.rail;
    return (
        <div className="ml-[15px] flex gap-3 border-l-2 border-dashed py-2 pl-5" style={{ borderColor: "var(--naidee-stone-300)" }}>
            <div className="flex flex-col gap-1 text-[13px] text-muted-foreground">
                {rail ? (
                    <>
                        <div className="flex items-center gap-1.5">
                            <FootprintsIcon className="size-3.5" /> เดินไปสถานี {travel.rail!.walk_to_station_min} นาที
                        </div>
                        {travel.rail!.legs.map((leg, i) => (
                            <div key={i} className="flex items-center gap-1.5 font-medium text-foreground">
                                <TrainFrontIcon className="size-3.5" style={{ color: "var(--primary)" }} />
                                {lineShort(leg.line)}: {stationLabel(leg.from)} → {stationLabel(leg.to)} ({leg.stops} สถานี)
                            </div>
                        ))}
                        <div className="flex items-center gap-1.5">
                            <FootprintsIcon className="size-3.5" /> เดินจากสถานี {travel.rail!.walk_from_station_min} นาที
                        </div>
                        <div>รวม {travel.minutes} นาที (เดินตลอดทาง {travel.walk_min} นาที)</div>
                    </>
                ) : (
                    <div className="flex items-center gap-1.5">
                        <FootprintsIcon className="size-3.5" /> {describeTravel(travel)}
                        {travel.walk_m > 0 && <span>· {(travel.walk_m / 1000).toFixed(1)} กม.</span>}
                    </div>
                )}
            </div>
        </div>
    );
}

function Dot({ label, color }: { label: string; color: string }) {
    return (
        <div
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
            style={{ background: color, boxShadow: "var(--shadow-pin)" }}
        >
            {label}
        </div>
    );
}

export interface TripTimelineProps {
    plan: TripPlan;
    /** Shown on each stop when given: the user cannot go there. */
    onCantGo?: (eventId: string) => void;
    onOpenEvent?: (eventId: string) => void;
}

export function TripTimeline({ plan, onCantGo, onOpenEvent }: TripTimelineProps) {
    return (
        <div className="flex flex-col">
            {plan.warnings.length > 0 && (
                <div className="mb-3 flex flex-col gap-1.5 rounded-2xl p-3 text-[13px]" style={{ background: "var(--naidee-yellow-100)" }}>
                    {plan.warnings.map((w, i) => (
                        <div key={i} className="flex items-start gap-2">
                            <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" style={{ color: "var(--naidee-yellow-600)" }} />
                            <span>{w.message}</span>
                        </div>
                    ))}
                </div>
            )}

            <div className="flex items-center gap-3">
                <Dot label="เริ่ม" color="#16A34A" />
                <div>
                    <div className="text-[15px] font-semibold">{plan.start.label || "จุดเริ่มต้น"}</div>
                    <div className="text-[13px] text-muted-foreground">
                        ออกเดินทาง {plan.start.time}
                        {plan.start.earliest && plan.start.earliest !== plan.start.time && " (ออกเร็วกว่านี้จะไปรอที่จุดแรก)"}
                    </div>
                </div>
            </div>

            {plan.stops.map((stop, i) => {
                const category = primaryCategory(stop.event.categories);
                return (
                    <div key={stop.event.id}>
                        <TravelRow travel={stop.travel} />
                        <div className="flex gap-3">
                            <Dot label={String(i + 1)} color="var(--primary)" />
                            <div className="min-w-0 flex-1 rounded-2xl border p-3" style={{ borderColor: "var(--naidee-stone-200)" }}>
                                <div className="flex items-start justify-between gap-2">
                                    <button
                                        type="button"
                                        className="min-w-0 text-left"
                                        onClick={() => onOpenEvent?.(stop.event.id)}
                                        disabled={!onOpenEvent}
                                    >
                                        <div className="truncate text-[15px] font-semibold">{stop.event.title ?? "ไม่มีชื่อกิจกรรม"}</div>
                                        <div className="flex items-center gap-1 truncate text-[13px] text-muted-foreground">
                                            <MapPinIcon className="size-3.5 shrink-0" /> {stop.event.venue?.name}
                                        </div>
                                    </button>
                                    {category && (
                                        <span
                                            className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                                            style={{ background: categoryColorVar(category) }}
                                        >
                                            {categoryLabel(category)}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                                    <span className="flex items-center gap-1 font-semibold tabular-nums">
                                        <ClockIcon className="size-3.5" /> {clock(stop.start_at)} ถึง {clock(stop.leave_at)}
                                    </span>
                                    <span className="text-muted-foreground">อยู่ {stop.stay_min} นาที</span>
                                    {stop.wait_min > 0 && (
                                        <span className="text-muted-foreground">
                                            ถึง {clock(stop.arrive_at)} รอเปิด {stop.wait_min} นาที
                                        </span>
                                    )}
                                    {stop.late_min > 0 && (
                                        <span style={{ color: "var(--naidee-orange-700)" }}>ช้ากว่าเวลาเริ่ม {stop.late_min} นาที</span>
                                    )}
                                </div>
                                {onCantGo && (
                                    <button
                                        type="button"
                                        onClick={() => onCantGo(stop.event.id)}
                                        className="mt-2 flex items-center gap-1 text-[13px] font-semibold"
                                        style={{ color: "var(--naidee-orange-700)" }}
                                    >
                                        <XCircleIcon className="size-3.5" /> ไปไม่ได้
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}

            <TravelRow travel={plan.return_travel} />
            <div className="flex items-center gap-3">
                <Dot label="จบ" color="#1C1917" />
                <div>
                    <div className="text-[15px] font-semibold">
                        {plan.end.same_as_start ? `กลับ${plan.start.label ? ` ${plan.start.label}` : "จุดเริ่มต้น"}` : plan.end.label || "จุดสิ้นสุด"}
                    </div>
                    <div className="text-[13px] text-muted-foreground">
                        ถึงประมาณ {clock(plan.finish_at)} · เดินทางรวม {plan.total_travel_min} นาที
                    </div>
                </div>
            </div>

            {plan.router === "straight_line" && (
                <p className="mt-3 text-[12px] text-muted-foreground">เวลาเดินเป็นค่าประมาณจากระยะทางตรง อาจคลาดเคลื่อนได้</p>
            )}
        </div>
    );
}
