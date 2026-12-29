"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFetch, ConfigAuditRow, ConfigEntry, ConfigGroup, ConfigList, Summary } from "@/lib/admin/api";
import { AuditList } from "@/components/admin/config/audit-list";
import { ConfigRow } from "@/components/admin/config/config-row";
import { TokenNotice } from "@/components/admin/token-notice";
import { usePoll } from "@/components/admin/use-poll";
import { cn } from "@/lib/utils";

type Filter = "all" | "admin" | "secret" | "attention";

/** Saved but not in force. */
const needsAttention = (entry: ConfigEntry) => entry.pending;

const MATCHES: Record<Filter, (entry: ConfigEntry) => boolean> = {
    all: () => true,
    admin: (entry) => entry.source === "admin",
    secret: (entry) => entry.secret,
    attention: needsAttention
};

function matchesSearch(entry: ConfigEntry, query: string): boolean {
    const text = [entry.key, entry.label, entry.description, entry.note, ...(entry.used_in ?? []).flatMap((usage) => [usage.stage, usage.file])].join(" ").toLowerCase();
    return query
        .toLowerCase()
        .split(/\s+/)
        .every((word) => text.includes(word));
}

const loadSummary = () => adminFetch<Summary>("pipeline/summary");
/** Right after a save the new token is being checked: poll fast until there is an answer. */
const isChecking = (summary: Summary) => summary.instagram_token?.state === "unknown" && !summary.instagram_token.checked_at;

export default function AdminConfigPage() {
    const { data: summary, refresh: refreshSummary } = usePoll(loadSummary, isChecking);
    const [list, setList] = useState<ConfigList | null>(null);
    const [audit, setAudit] = useState<ConfigAuditRow[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("all");

    const [version, setVersion] = useState(0);
    const reload = useCallback(() => {
        setVersion((current) => current + 1);
        void refreshSummary();
    }, [refreshSummary]);

    useEffect(() => {
        let cancelled = false;
        Promise.all([adminFetch<ConfigList>("configs"), adminFetch<{ data: ConfigAuditRow[] }>("configs/audit")])
            .then(([configs, auditRes]) => {
                if (cancelled) return;
                setList(configs);
                setAudit(auditRes.data);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [version]);

    const entries = useMemo(() => list?.keys ?? [], [list]);
    const groups = useMemo(() => {
        const known: ConfigGroup[] = list?.groups ?? [...new Set(entries.map((entry) => entry.group))].map((id) => ({ id, label: id, description: "" }));
        const visible = entries.filter((entry) => MATCHES[filter](entry) && matchesSearch(entry, query.trim()));
        return known.map((group) => ({ ...group, entries: visible.filter((entry) => entry.group === group.id) })).filter((group) => group.entries.length > 0);
    }, [list, entries, filter, query]);

    const count = (which: Filter) => entries.filter(MATCHES[which]).length;
    const filters: { id: Filter; label: string }[] = [
        { id: "all", label: "ทั้งหมด" },
        { id: "admin", label: "ตั้งโดย Admin" },
        { id: "secret", label: "Secret" },
        ...(count("attention") > 0 || filter === "attention" ? [{ id: "attention" as const, label: "ยังไม่มีผล" }] : [])
    ];

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-xl font-semibold">Config</h1>
                <p className="text-sm text-muted-foreground">
                    ทุกค่าเริ่มจาก Default ซึ่งมาจาก .env ถ้าตั้งค่า Admin ที่นี่ ระบบจะใช้ค่า Admin แทน และกดกลับไปใช้ Default ได้ทุกเมื่อ
                </p>
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {list && !list.ingestion_reachable ? (
                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                    ติดต่อ ingestion service ไม่ได้ ({list.ingestion_error}) จึงไม่เห็นค่า Default และค่าที่บันทึกจะมีผลเมื่อ service กลับมาอ่าน config
                </p>
            ) : null}
            <TokenNotice token={summary?.instagram_token} />
            {list && !list.encryption_ready ? (
                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">CONFIG_ENCRYPTION_KEY ยังไม่ได้ตั้งที่ core-api จึงบันทึกหรือดู secret ไม่ได้</p>
            ) : null}
            {list?.problems?.length ? (
                <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                    <p className="font-medium">ingestion service ข้ามค่าเหล่านี้:</p>
                    <ul className="list-disc pl-5">
                        {list.problems.map((problem) => (
                            <li key={problem} className="break-words">
                                {problem}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}

            {!list && !error ? (
                <div className="space-y-3">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-40 w-full" />
                    <Skeleton className="h-40 w-full" />
                </div>
            ) : null}

            {list ? (
                <div className="gap-8 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)]">
                    <nav aria-label="หมวด config" className="hidden lg:block">
                        <ul className="sticky top-20 space-y-0.5 text-sm">
                            {groups.map((group) => (
                                <li key={group.id}>
                                    <a href={`#group-${group.id}`} className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                                        <span className="min-w-0 flex-1 truncate">{group.label}</span>
                                        <span className="text-xs tabular-nums">{group.entries.length}</span>
                                    </a>
                                </li>
                            ))}
                            <li>
                                <a href="#history" className="block rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                                    ประวัติ
                                </a>
                            </li>
                        </ul>
                    </nav>

                    <div className="min-w-0 space-y-8">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative min-w-56 flex-1">
                                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="search"
                                    aria-label="ค้นหา config"
                                    placeholder="ค้นหาจากชื่อ คำอธิบาย หรือไฟล์ที่ใช้"
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                    className="h-9 w-full rounded-md border bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                                />
                            </div>
                            <div role="group" aria-label="กรอง config" className="flex flex-wrap gap-1">
                                {filters.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        aria-pressed={filter === item.id}
                                        onClick={() => setFilter(item.id)}
                                        className={cn(
                                            "h-9 rounded-md border px-3 text-sm whitespace-nowrap",
                                            filter === item.id ? "border-primary/40 bg-accent font-medium text-accent-foreground" : "bg-background text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        {item.label} <span className="tabular-nums">{count(item.id)}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {groups.length === 0 ? <p className="rounded-lg border bg-background p-6 text-center text-sm text-muted-foreground">ไม่มี config ที่ตรงกับการค้นหา</p> : null}

                        {groups.map((group) => (
                            <section key={group.id} id={`group-${group.id}`} className="scroll-mt-20 space-y-2">
                                <div>
                                    <h2 className="text-base font-semibold">{group.label}</h2>
                                    {group.description ? <p className="text-sm text-muted-foreground">{group.description}</p> : null}
                                </div>
                                <ul className="divide-y rounded-lg border bg-background">
                                    {group.entries.map((entry) => (
                                        <ConfigRow key={entry.key} entry={entry} onChanged={reload} />
                                    ))}
                                </ul>
                            </section>
                        ))}

                        <section id="history" className="scroll-mt-20 space-y-2">
                            <div>
                                <h2 className="text-base font-semibold">ประวัติการแก้ไขและการดู secret</h2>
                                <p className="text-sm text-muted-foreground">เก็บว่าใครทำอะไรเมื่อไร ไม่เก็บตัวค่า</p>
                            </div>
                            <AuditList rows={audit} />
                        </section>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
