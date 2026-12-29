"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFetch, ConfigEntry, ConfigList, InstagramTokenStatus, isTokenChecking, Summary } from "@/lib/admin/api";
import { GRAPH_EXPLORER_URL, REQUIRED_PERMISSIONS } from "@/lib/admin/ig-token";
import { ConfigRow } from "@/components/admin/config/config-row";
import { formatDateTime, formatRelative } from "@/components/admin/format";
import { ExchangeForm } from "@/components/admin/ig-token/exchange-form";
import { usePoll } from "@/components/admin/use-poll";
import { cn } from "@/lib/utils";

const loadSummary = () => adminFetch<Summary>("pipeline/summary");

export function IgTokenView() {
    const { data: summary, refresh: refreshSummary } = usePoll(loadSummary, isTokenChecking);
    const [list, setList] = useState<ConfigList | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [version, setVersion] = useState(0);

    const reload = useCallback(() => {
        setVersion((current) => current + 1);
        void refreshSummary();
    }, [refreshSummary]);

    useEffect(() => {
        let cancelled = false;
        adminFetch<ConfigList>("configs")
            .then((configs) => {
                if (cancelled) return;
                setList(configs);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [version]);

    const find = (key: string) => list?.keys.find((entry) => entry.key === key);
    const app = ["META_APP_ID", "META_APP_SECRET"].map(find).filter((entry) => entry !== undefined);
    const appReady = app.length === 2 && app.every((entry) => Boolean(entry.value));

    return (
        <div className="max-w-4xl space-y-6">
            <div>
                <h1 className="text-xl font-semibold">IG Token</h1>
                <p className="text-sm text-muted-foreground">แลก token จาก Graph API Explorer เป็นแบบ 60 วัน แล้วนำไปใช้ดึงโพสต์จาก Instagram</p>
            </div>

            {error ? <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {!list && !error ? <Skeleton className="h-64 w-full" /> : null}

            {list ? (
                <>
                    <CurrentToken status={summary?.instagram_token} entry={find("IG_ACCESS_TOKEN")} />

                    {app.length < 2 ? (
                        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">core-api ที่รันอยู่ยังไม่รองรับหน้านี้ ต้อง deploy เวอร์ชันใหม่ก่อน</p>
                    ) : (
                        <>
                            {!list.encryption_ready ? (
                                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">CONFIG_ENCRYPTION_KEY ยังไม่ได้ตั้งที่ core-api จึงบันทึก token ลงระบบไม่ได้ แต่ยังแลกแล้วคัดลอกได้</p>
                            ) : null}

                            <section className="space-y-2">
                                <h2 className="text-base font-semibold">1. ออก token ใน Graph API Explorer</h2>
                                <div className="space-y-3 rounded-lg border bg-background p-4 text-sm">
                                    <p>
                                        เลือก Meta app {find("META_APP_ID")?.value ? <>ที่มี App ID <span className="font-mono">{find("META_APP_ID")?.value}</span></> : "ของเรา"} แล้วกด Generate Access Token โดยเลือกสิทธิ์{" "}
                                        {REQUIRED_PERMISSIONS.map((permission, index) => (
                                            <span key={permission}>
                                                {index ? ", " : ""}
                                                <span className="font-mono text-[13px]">{permission}</span>
                                            </span>
                                        ))}
                                    </p>
                                    <a href={GRAPH_EXPLORER_URL} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                                        เปิด Graph API Explorer <ExternalLinkIcon />
                                    </a>
                                </div>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-semibold">2. แลกเป็น token 60 วัน</h2>
                                <ExchangeForm ready={appReady} canSave={list.encryption_ready} onSaved={reload} />
                            </section>

                            <section id="meta-app" className="scroll-mt-20 space-y-2">
                                <div>
                                    <h2 className="text-base font-semibold">Meta app ที่ใช้แลก token</h2>
                                    <p className="text-sm text-muted-foreground">ตั้งครั้งเดียว ดูค่าได้ที่ App settings &gt; Basic ใน Meta for Developers</p>
                                </div>
                                <ul className="divide-y rounded-lg border bg-background">
                                    {app.map((entry) => (
                                        <ConfigRow key={entry.key} entry={entry} onChanged={reload} />
                                    ))}
                                </ul>
                            </section>
                        </>
                    )}
                </>
            ) : null}
        </div>
    );
}

const STATE: Record<InstagramTokenStatus["state"], { label: string; className: string }> = {
    ok: { label: "ใช้งานได้", className: "bg-emerald-100 text-emerald-800" },
    unusable: { label: "ใช้ไม่ได้", className: "bg-red-100 text-red-800" },
    unknown: { label: "กำลังตรวจ", className: "bg-slate-100 text-slate-700" }
};

/** The token in force, as the ingestion service sees it. */
function CurrentToken({ status, entry }: { status: InstagramTokenStatus | null | undefined; entry: ConfigEntry | undefined }) {
    const state = status ? STATE[status.state] : null;
    const label = status?.state === "unknown" && status.checked_at ? "ยังตรวจไม่ได้" : state?.label;

    return (
        <section aria-label="token ที่ใช้อยู่" className="space-y-1 rounded-lg border bg-background p-4 text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="font-semibold">Token ที่ใช้อยู่</h2>
                <span className="font-mono">{entry?.value || "ยังไม่ได้ตั้ง"}</span>
                <span role="status" className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium", state?.className ?? STATE.unknown.className)}>
                    {label ?? "ไม่ทราบสถานะ"}
                </span>
            </div>
            <p className="text-xs text-muted-foreground">
                {entry?.source === "admin" && entry.updated_at ? `ตั้งจากหน้าแอดมินเมื่อ ${formatDateTime(entry.updated_at)}` : "มาจาก .env"}
                {status?.checked_at ? ` ตรวจล่าสุด ${formatRelative(status.checked_at)}` : ""}
            </p>
            {status?.state === "unusable" && status.message ? (
                <p className="text-xs break-words text-red-700">
                    Instagram ตอบว่า: {status.message}
                    {status.code ? ` (code ${status.code})` : ""}
                </p>
            ) : null}
        </section>
    );
}
