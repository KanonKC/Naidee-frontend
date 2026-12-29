"use client";

import Link from "next/link";
import { useState } from "react";
import { PlayIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminFetch, AdminApiError, PipelineStep, Run, Step, STEP_LABEL, Summary } from "@/lib/admin/api";
import { usePoll } from "@/components/admin/use-poll";
import { StatusBadge } from "@/components/admin/status-badge";
import { RunsTable, Counters } from "@/components/admin/runs-table";
import { TokenNotice } from "@/components/admin/token-notice";
import { formatDuration, formatRelative, formatTime, ROUTER_LABEL } from "@/components/admin/format";

const LIMIT_HINT: Record<PipelineStep, string> = {
    ingestion: "โพสต์ล่าสุดต่อ account (ว่าง = IG_MEDIA_LIMIT)",
    filter: "จำนวนโพสต์สูงสุดรอบนี้ (ว่าง = FILTER_POST_LIMIT)",
    processing: "จำนวนโพสต์สูงสุดรอบนี้ (ว่าง = LLM_POST_LIMIT)"
};

interface Dashboard {
    summary: Summary;
    recent: Run[];
}

async function loadDashboard(): Promise<Dashboard> {
    const [summary, recent] = await Promise.all([
        adminFetch<Summary>("pipeline/summary"),
        adminFetch<{ data: Run[] }>("runs?limit=15")
    ]);
    return { summary, recent: recent.data };
}

function isBusy(data: Dashboard): boolean {
    return Boolean(data.summary.run_all_in_progress) || data.summary.steps.some((step) => step.open !== null) || Boolean(data.summary.transit?.open) || Boolean(data.summary.walking?.open) || Boolean(data.summary.food?.open);
}

export default function AdminDashboardPage() {
    const { data, error, refresh } = usePoll(loadDashboard, isBusy);
    const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

    async function trigger(step: Step | "all", limit?: number) {
        setNotice(null);
        try {
            const res = await adminFetch<{ run_id: string | null }>(`pipeline/${step}/run`, { method: "POST", body: limit ? { limit } : {} });
            setNotice({ tone: "ok", text: step === "all" ? "เริ่ม Run all แล้ว (ingest แล้ว filter แล้ว process)" : `เริ่ม ${STEP_LABEL[step]} run #${res.run_id} แล้ว` });
        } catch (err) {
            const body = err instanceof AdminApiError ? (err.body as { message?: string; run_id?: string } | null) : null;
            if (err instanceof AdminApiError && err.status === 409) {
                setNotice({ tone: "error", text: `${body?.message ?? "มีรันค้างอยู่"}${body?.run_id ? ` (#${body.run_id})` : ""}` });
            } else {
                setNotice({ tone: "error", text: (err as Error).message });
            }
        }
        void refresh();
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold">Pipeline</h1>
                    <p className="text-sm text-muted-foreground">Ingest ดึงโพสต์จาก IG, Filter คัดว่าเป็นงานไหม, Process สกัดข้อมูล event</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => void refresh()}>
                        <RefreshCwIcon /> Refresh
                    </Button>
                    <ConfirmButton
                        label="Run all"
                        confirmText="รัน ingest แล้ว filter แล้ว process ต่อกัน?"
                        disabled={Boolean(data?.summary.run_all_in_progress)}
                        onConfirm={() => trigger("all")}
                    />
                </div>
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {data && !data.summary.ingestion_reachable ? (
                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                    ติดต่อ ingestion service ไม่ได้: {data.summary.ingestion_error}. ประวัติยังดูได้ แต่สั่งรันไม่ได้
                </p>
            ) : null}
            <TokenNotice token={data?.summary.instagram_token} />
            {notice ? (
                <p className={notice.tone === "ok" ? "rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" : "rounded-md bg-red-50 p-3 text-sm text-red-700"}>
                    {notice.text}
                </p>
            ) : null}
            {data?.summary.run_all_in_progress ? <p className="rounded-md bg-sky-50 p-3 text-sm text-sky-800">กำลัง Run all อยู่</p> : null}

            <div className="grid gap-4 md:grid-cols-3">
                {(data?.summary.steps ?? []).map((step) => (
                    <StepCard
                        key={step.step}
                        step={step.step}
                        latest={step.latest}
                        open={step.open}
                        nextRun={step.next_run}
                        notReady={step.step === "ingestion" && data?.summary.instagram_token?.state === "unusable"}
                        backlog={
                            step.step === "filter"
                                ? `${data!.summary.backlog.awaiting_filter} โพสต์รอ filter`
                                : step.step === "processing"
                                  ? `${data!.summary.backlog.awaiting_processing} โพสต์รอ process`
                                  : null
                        }
                        onRun={(limit) => trigger(step.step, limit)}
                    />
                ))}
                {!data && !error ? <p className="text-sm text-muted-foreground">กำลังโหลด...</p> : null}
            </div>

            {data?.summary.transit ? (
                <section className="space-y-2">
                    <div>
                        <h2 className="font-semibold">งานแยก</h2>
                        <p className="text-sm text-muted-foreground">กดรันเองเท่านั้น ไม่รวมอยู่ใน Run all</p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <StationsCard transit={data.summary.transit} onRun={() => trigger("transit")} />
                        {data.summary.walking ? (
                            <WalkingCard walking={data.summary.walking} hasStations={data.summary.transit.stations > 0} onRun={() => trigger("walking")} />
                        ) : null}
                        {data.summary.food ? <FoodCard food={data.summary.food} onRun={(limit) => trigger("food", limit)} /> : null}
                    </div>
                </section>
            ) : null}

            <section className="space-y-2">
                <div className="flex items-center justify-between">
                    <h2 className="font-semibold">รันล่าสุด</h2>
                    <Link href="/admin/runs" className="text-sm text-primary hover:underline">
                        ดูทั้งหมด
                    </Link>
                </div>
                <RunsTable runs={data?.recent ?? []} />
            </section>
        </div>
    );
}

function StepCard({
    step,
    latest,
    open,
    nextRun,
    backlog,
    notReady,
    onRun
}: {
    step: PipelineStep;
    latest: Run | null;
    open: Run | null;
    nextRun: string | null;
    backlog: string | null;
    /** The service is up but this step cannot do its work. */
    notReady: boolean;
    onRun: (limit?: number) => Promise<void>;
}) {
    const [limit, setLimit] = useState("");
    const shown = open ?? latest;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                        {STEP_LABEL[step]}
                        {notReady ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">ไม่พร้อมใช้งาน</span> : null}
                    </span>
                    <RunBadges run={shown} />
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
                <LastRun run={shown} />
                <div className="text-xs text-muted-foreground">
                    Cron ถัดไป: {nextRun ? `${formatTime(nextRun)} (${formatRelative(nextRun)})` : "-"}
                    {backlog ? <div>{backlog}</div> : null}
                </div>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        placeholder="limit"
                        title={LIMIT_HINT[step]}
                        value={limit}
                        onChange={(event) => setLimit(event.target.value)}
                        className="h-8 w-24 rounded-md border bg-background px-2 text-sm"
                    />
                    <ConfirmButton
                        label={`Run ${STEP_LABEL[step]}`}
                        confirmText={`เริ่ม ${STEP_LABEL[step]}${limit ? ` (limit ${limit})` : ""}?`}
                        disabled={open !== null}
                        onConfirm={() => onRun(limit ? Number(limit) : undefined)}
                    />
                </div>
            </CardContent>
        </Card>
    );
}

function StationsCard({ transit, onRun }: { transit: NonNullable<Summary["transit"]>; onRun: () => Promise<void> }) {
    const shown = transit.open ?? transit.latest;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    สถานีรถไฟฟ้า (BTS/MRT)
                    <RunBadges run={shown} />
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
                <LastRun run={shown} />
                <div className="text-xs text-muted-foreground">
                    ในระบบมี {transit.stations} สถานี
                    {transit.refreshed_at ? ` ดึงล่าสุด ${formatTime(transit.refreshed_at)} (${formatRelative(transit.refreshed_at)})` : ""}
                    <div>{transit.venues_pending} venue รอจับคู่สถานี (ทำตอนจบ Process รอบถัดไป หรือกดคำนวณเวลาเดินใหม่)</div>
                </div>
                <ConfirmButton
                    label="ดึงข้อมูลสถานีใหม่"
                    confirmText="ดึงสถานีทั้งหมดจาก OpenStreetMap ใหม่ แล้วให้ทุก venue จับคู่สถานีใหม่?"
                    disabled={transit.open !== null}
                    onConfirm={onRun}
                />
            </CardContent>
        </Card>
    );
}

function WalkingCard({ walking, hasStations, onRun }: { walking: NonNullable<Summary["walking"]>; hasStations: boolean; onRun: () => Promise<void> }) {
    const shown = walking.open ?? walking.latest;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    เวลาเดินไปสถานี (OSRM)
                    <RunBadges run={shown} />
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
                <LastRun run={shown} />
                <div className="text-xs text-muted-foreground">
                    {shown?.router ? <div>วิธีคำนวณ: {ROUTER_LABEL[shown.router] ?? shown.router}</div> : null}
                    {hasStations ? "คำนวณใหม่ทุก venue โดยไม่ดึงสถานีและไม่รัน Process" : "ยังไม่มีสถานีในระบบ ต้องดึงข้อมูลสถานีก่อน"}
                </div>
                <ConfirmButton
                    label="คำนวณเวลาเดินใหม่"
                    confirmText="คำนวณเวลาเดินจากทุก venue ไปสถานีใกล้เคียงใหม่?"
                    disabled={walking.open !== null || !hasStations}
                    onConfirm={onRun}
                />
            </CardContent>
        </Card>
    );
}

function FoodCard({ food, onRun }: { food: NonNullable<Summary["food"]>; onRun: (limit?: number) => Promise<void> }) {
    const [limit, setLimit] = useState("");
    const shown = food.open ?? food.latest;
    const count = limit || "50";

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    แผนที่ของกิน (Food)
                    <RunBadges run={shown} />
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
                <LastRun run={shown} />
                <div className="text-xs text-muted-foreground">
                    {food.sources.length > 0 ? `ดึงจาก ${food.sources.map((name) => `@${name}`).join(", ")}` : "ยังไม่มี source ประเภทของกิน เพิ่มได้ที่หน้า IG Sources"}
                    <div>
                        อยู่บนแผนที่ {food.places_visible} ร้าน ·{" "}
                        <Link href="/admin/food" className="text-primary hover:underline">
                            รอปักหมุด {food.places_to_review} ร้าน
                        </Link>
                        {food.awaiting_posts > 0 ? ` · ${food.awaiting_posts} โพสต์รออ่าน` : ""}
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        min={1}
                        max={5000}
                        inputMode="numeric"
                        placeholder="50"
                        aria-label="จำนวนโพสต์ล่าสุดที่ดึง"
                        title="จำนวนโพสต์ล่าสุดที่ดึงต่อ account (ว่าง = 50)"
                        value={limit}
                        onChange={(event) => setLimit(event.target.value)}
                        className="h-8 w-24 rounded-md border bg-background px-2 text-sm"
                    />
                    <ConfirmButton
                        label="Run Food"
                        confirmText={`อ่าน ${count} โพสต์ล่าสุด? โพสต์ที่อ่านแล้วจะไม่ส่งให้ AI ซ้ำ`}
                        disabled={food.open !== null || food.sources.length === 0}
                        onConfirm={() => onRun(limit ? Number(limit) : undefined)}
                    />
                </div>
            </CardContent>
        </Card>
    );
}

function RunBadges({ run }: { run: Run | null }) {
    if (!run) return null;
    return (
        <span className="flex gap-1">
            <StatusBadge value={run.status} />
            {run.stale ? <StatusBadge value="stale" /> : null}
        </span>
    );
}

function LastRun({ run }: { run: Run | null }) {
    if (!run) return <p className="text-muted-foreground">ยังไม่เคยรัน</p>;
    return (
        <div className="space-y-1">
            <Link href={`/admin/runs/${run.step}/${run.id}`} className="text-primary hover:underline">
                Run #{run.id}
            </Link>
            <span className="text-muted-foreground">
                {" "}
                {formatTime(run.started_at)} ({formatDuration(run.duration_ms)})
            </span>
            <div className="text-xs text-muted-foreground">
                {run.error ? <span className="text-red-700">{run.error}</span> : <Counters counters={run.counters} />}
            </div>
        </div>
    );
}

/** Two-step button: the first press asks, the second runs. */
function ConfirmButton({ label, confirmText, disabled, onConfirm }: { label: string; confirmText: string; disabled?: boolean; onConfirm: () => Promise<void> }) {
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);

    if (!asking) {
        return (
            <Button size="sm" disabled={disabled} onClick={() => setAsking(true)}>
                <PlayIcon /> {label}
            </Button>
        );
    }
    return (
        <span className="flex items-center gap-1 text-xs">
            <span className="hidden text-muted-foreground lg:inline">{confirmText}</span>
            <Button
                size="sm"
                disabled={busy}
                onClick={async () => {
                    setBusy(true);
                    await onConfirm();
                    setBusy(false);
                    setAsking(false);
                }}
            >
                ยืนยัน
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
                ยกเลิก
            </Button>
        </span>
    );
}
