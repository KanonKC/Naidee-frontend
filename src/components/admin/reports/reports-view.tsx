"use client";

import { useCallback, useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/components/admin/format";
import { ReportSheet } from "@/components/admin/reports/report-sheet";
import { TopicLabels } from "@/components/admin/reports/topic-labels";
import { adminFetch } from "@/lib/admin/api";
import { REPORTS_CHANGED, type InboxItem } from "@/lib/admin/reports";
import type { VenueList } from "@/lib/admin/venues";
import { cn } from "@/lib/utils";

const TABS = [
    { id: "open", label: "ยังไม่จัดการ", empty: "ไม่มีเรื่องที่รอจัดการ" },
    { id: "closed", label: "จัดการแล้ว", empty: "ยังไม่มีเรื่องที่จัดการแล้ว" }
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ReportsView({ icons }: { icons: string[] }) {
    const [tab, setTab] = useState<TabId>("open");
    const [items, setItems] = useState<{ tab: TabId; data: InboxItem[] } | null>(null);
    const [venues, setVenues] = useState<VenueList | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let cancelled = false;
        Promise.all([adminFetch<{ data: InboxItem[] }>(`event-reports?status=${tab}`), adminFetch<VenueList>("venues")])
            .then(([reports, venueList]) => {
                if (cancelled) return;
                setItems({ tab, data: reports.data });
                setVenues(venueList);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [tab, version]);

    const onDone = useCallback((text: string, close: boolean) => {
        setNotice(text);
        if (close) setSelectedId(null);
        setVersion((current) => current + 1);
        window.dispatchEvent(new Event(REPORTS_CHANGED));
    }, []);

    const list = items?.tab === tab ? items.data : null;
    const current = TABS.find((entry) => entry.id === tab)!;

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-xl font-semibold">Reports</h1>
                <p className="text-sm text-muted-foreground">อีเวนต์ที่มีคนแจ้งว่าข้อมูลผิด ทุกฟิลด์ที่แก้จะถูกบันทึกไว้เป็นตัวอย่างความผิดพลาดของ AI</p>
            </div>

            <div className="flex flex-wrap gap-1" role="group" aria-label="สถานะ">
                {TABS.map((entry) => (
                    <button
                        key={entry.id}
                        type="button"
                        aria-pressed={entry.id === tab}
                        onClick={() => {
                            setTab(entry.id);
                            setNotice(null);
                        }}
                        className={cn("h-8 rounded-full border px-3 text-sm", entry.id === tab ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground")}
                    >
                        {entry.label}
                    </button>
                ))}
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {notice ? (
                <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
                    {notice}
                </p>
            ) : null}

            {!list ? (
                error ? null : <Skeleton className="h-60 w-full" />
            ) : list.length === 0 ? (
                <p className="rounded-lg border bg-background py-8 text-center text-sm text-muted-foreground">{current.empty}</p>
            ) : (
                <ul className="divide-y rounded-lg border bg-background">
                    {list.map((item) => (
                        <li key={item.event.id}>
                            <button
                                type="button"
                                onClick={() => {
                                    setNotice(null);
                                    setSelectedId(item.event.id);
                                }}
                                className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left text-sm hover:bg-muted/40"
                            >
                                <span className="min-w-0 flex-1 basis-60">
                                    <span className="block truncate font-medium">{item.event.title ?? "ไม่มีชื่องาน"}</span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                        {item.event.venue_name ?? "ไม่มีสถานที่"} · @{item.event.post.username}
                                    </span>
                                </span>
                                <TopicLabels reports={item.reports} />
                                <span className="text-xs text-muted-foreground">{formatDateTime(item.reports[0].closed_at ?? item.reports[0].created_at)}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {venues ? (
                <ReportSheet
                    item={list?.find((item) => item.event.id === selectedId) ?? null}
                    venues={venues}
                    icons={icons}
                    notice={notice}
                    onClose={() => setSelectedId(null)}
                    onDone={onDone}
                />
            ) : null}
        </div>
    );
}
