"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PlusIcon, RefreshCwIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFetch } from "@/lib/admin/api";
import { DEFAULT_REFRESH_BATCH, hasProblem, KIND_LABEL, matchesIgSource, refreshAllIgProfiles, type IgSource, type RefreshProgress } from "@/lib/admin/ig-sources";
import { formatRelative } from "@/components/admin/format";
import { IgAvatar } from "@/components/admin/ig-sources/ig-avatar";
import { IgSourceSheet } from "@/components/admin/ig-sources/ig-source-sheet";
import { cn } from "@/lib/utils";

const FILTERS: { id: string; label: string; test: (source: IgSource) => boolean }[] = [
    { id: "all", label: "ทั้งหมด", test: () => true },
    { id: "active", label: "เปิดอยู่", test: (source) => source.is_active },
    { id: "inactive", label: "ปิดอยู่", test: (source) => !source.is_active },
    { id: "problem", label: "มีปัญหา", test: hasProblem }
];

export function IgSourcesView() {
    const [sources, setSources] = useState<IgSource[] | null>(null);
    const [batchSize, setBatchSize] = useState(DEFAULT_REFRESH_BATCH);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [filterId, setFilterId] = useState("all");
    /** A source id, or "new" while adding one. */
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);
    const reload = useCallback(() => setVersion((current) => current + 1), []);

    useEffect(() => {
        let cancelled = false;
        adminFetch<{ data: IgSource[]; profile_batch_size?: number }>("ig-sources")
            .then((res) => {
                if (cancelled) return;
                setSources(res.data);
                setBatchSize(res.profile_batch_size ?? DEFAULT_REFRESH_BATCH);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [version]);

    const [refresh, setRefresh] = useState<RefreshProgress | null>(null);
    const refreshing = useRef<AbortController | null>(null);
    useEffect(() => () => refreshing.current?.abort(), []);

    function refreshAll() {
        if (!sources || refresh?.running) return;
        const controller = new AbortController();
        refreshing.current = controller;
        const showSaved = (saved: IgSource) => setSources((current) => current?.map((source) => (source.id === saved.id ? saved : source)) ?? null);
        void refreshAllIgProfiles(sources, batchSize, showSaved, setRefresh, controller.signal);
    }

    const filter = FILTERS.find((entry) => entry.id === filterId)!;
    const visible = (sources ?? []).filter((source) => filter.test(source) && matchesIgSource(source, query.trim()));

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-72">
                    <h1 className="text-xl font-semibold">IG Sources</h1>
                    <p className="text-sm text-muted-foreground">บัญชี Instagram ที่ระบบดึงโพสต์มา ดึงเฉพาะบัญชีที่เปิดอยู่ ถ้าดึงไม่สำเร็จติดกันหลายรอบระบบจะปิดบัญชีนั้นให้เอง</p>
                </div>
                {sources ? (
                    <div className="flex flex-wrap gap-2">
                        <Button size="lg" variant="outline" disabled={refresh?.running || sources.length === 0} onClick={refreshAll}>
                            <RefreshCwIcon className={refresh?.running ? "animate-spin" : undefined} />
                            {refresh?.running ? `กำลังอัปเดต ${refresh.updated + refresh.failed.length}/${refresh.total}` : "อัปเดตชื่อและรูปทุกเพจ"}
                        </Button>
                        <Button size="lg" onClick={() => setSelectedId("new")}>
                            <PlusIcon /> เพิ่ม source
                        </Button>
                    </div>
                ) : null}
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

            {refresh ? <RefreshResult progress={refresh} /> : null}

            {!sources && !error ? (
                <div className="space-y-3">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-80 w-full" />
                </div>
            ) : null}

            {sources ? (
                <>
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="relative min-w-0 flex-1 basis-60">
                            <span className="sr-only">ค้นหา IG source</span>
                            <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="ค้นหา username ชื่อที่แสดง หรือข้อความ error"
                                className="h-9 w-full rounded-md border bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                            />
                        </label>
                        <div className="flex flex-wrap gap-1" role="group" aria-label="ตัวกรอง">
                            {FILTERS.map((entry) => (
                                <button
                                    key={entry.id}
                                    type="button"
                                    aria-pressed={entry.id === filterId}
                                    onClick={() => setFilterId(entry.id)}
                                    className={cn(
                                        "h-8 rounded-full border px-3 text-sm whitespace-nowrap",
                                        entry.id === filterId ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {entry.label} <span className="tabular-nums">{sources.filter(entry.test).length}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {visible.length === 0 ? (
                        <p className="rounded-lg border bg-background py-8 text-center text-sm text-muted-foreground">ไม่พบบัญชีที่ตรงกับการค้นหา</p>
                    ) : (
                        <ul className="divide-y rounded-lg border bg-background">
                            {visible.map((source) => (
                                <li key={source.id}>
                                    <SourceRow source={source} onOpen={() => setSelectedId(source.id)} />
                                </li>
                            ))}
                        </ul>
                    )}

                    <IgSourceSheet
                        source={selectedId === "new" ? "new" : sources.find((source) => source.id === selectedId) ?? null}
                        onClose={() => setSelectedId(null)}
                        onChanged={reload}
                        onCreated={(created) => {
                            // Into the list at once, so it shows without waiting for the reload.
                            setSources((current) => [...(current ?? []), created].sort((a, b) => a.username.localeCompare(b.username)));
                            setQuery("");
                            setFilterId("all");
                            // Straight to the new source, to see that it is the right account.
                            setSelectedId(created.id);
                            reload();
                        }}
                    />
                </>
            ) : null}
        </div>
    );
}

function RefreshResult({ progress }: { progress: RefreshProgress }) {
    const { batch_size, total, updated, without_picture, failed, stopped, running } = progress;
    if (running) return <p role="status" className="rounded-md bg-muted p-3 text-sm text-muted-foreground">กำลังดึงชื่อและรูปจาก Instagram ทีละ {batch_size} เพจ อย่าเพิ่งปิดหน้านี้</p>;

    const notTried = total - updated - failed.length;
    const clean = failed.length === 0 && without_picture.length === 0;
    return (
        <div role="status" className={cn("space-y-1 rounded-md p-3 text-sm", clean ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>
            <p className="font-medium">
                อัปเดตแล้ว {updated} จาก {total} เพจ
            </p>
            {stopped ? (
                <p>
                    หยุดก่อนครบ: {stopped}
                    {notTried > 0 ? ` (ยังไม่ได้ลอง ${notTried} เพจ)` : ""}
                </p>
            ) : null}
            {failed
                .filter(({ reason }) => reason !== stopped)
                .map(({ username, reason }) => (
                    <p key={username}>
                        @{username}: {reason}
                    </p>
                ))}
            {without_picture.length > 0 ? <p>ได้ชื่อแต่เก็บรูปไม่สำเร็จ: {without_picture.map((username) => `@${username}`).join(", ")}</p> : null}
        </div>
    );
}

function ActiveBadge({ active }: { active: boolean }) {
    return (
        <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700")}>
            {active ? "เปิดอยู่" : "ปิดอยู่"}
        </span>
    );
}

function SourceRow({ source, onOpen }: { source: IgSource; onOpen: () => void }) {
    return (
        <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 px-4 py-3 text-left text-sm hover:bg-muted/40">
            <IgAvatar source={source} className="size-10 text-base" />
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{source.display_name ?? `@${source.username}`}</span>
                    <ActiveBadge active={source.is_active} />
                    {source.kind === "food" ? <span className="inline-flex h-5 items-center rounded-full bg-orange-100 px-2 text-xs font-medium whitespace-nowrap text-orange-800">{KIND_LABEL.food}</span> : null}
                </span>
                <span className="block truncate text-xs text-muted-foreground">@{source.username}</span>
                {source.last_error ? (
                    <span className="block truncate text-xs text-red-700" title={source.last_error}>
                        {source.last_error}
                    </span>
                ) : null}
            </span>
            <span className="shrink-0 text-right text-xs text-muted-foreground">
                <span className="block">{source.last_synced_at ? `ดึงล่าสุด ${formatRelative(source.last_synced_at)}` : "ยังไม่เคยดึงสำเร็จ"}</span>
                {source.consecutive_failures > 0 ? <span className="block font-medium text-red-700">ล้มเหลวติดกัน {source.consecutive_failures} ครั้ง</span> : null}
                <span className="block tabular-nums">{source.post_count} โพสต์</span>
            </span>
        </button>
    );
}
