"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { adminFetch, ConfigEntry, ConfigList } from "@/lib/admin/api";
import { StatusBadge } from "@/components/admin/status-badge";
import { formatTime } from "@/components/admin/format";

const GROUP_LABEL: Record<string, string> = {
    instagram: "Instagram (Ingest)",
    llm: "LLM (Process)",
    filter: "Filter",
    batch: "Batch",
    geocode: "Geocode",
    schedule: "Schedule",
    alert: "Alert"
};

interface AuditRow {
    id: string;
    key: string;
    action: string;
    actor: string | null;
    value_fingerprint: string | null;
    at: string;
}

export default function AdminConfigPage() {
    const [list, setList] = useState<ConfigList | null>(null);
    const [audit, setAudit] = useState<AuditRow[]>([]);
    const [error, setError] = useState<string | null>(null);

    const [version, setVersion] = useState(0);
    const load = useCallback(async () => setVersion((current) => current + 1), []);

    useEffect(() => {
        let cancelled = false;
        Promise.all([adminFetch<ConfigList>("configs"), adminFetch<{ data: AuditRow[] }>("configs/audit")])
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

    const groups = new Map<string, ConfigEntry[]>();
    for (const entry of list?.keys ?? []) {
        groups.set(entry.group, [...(groups.get(entry.group) ?? []), entry]);
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-xl font-semibold">Config</h1>
                <p className="text-sm text-muted-foreground">
                    ค่าที่ตั้งที่นี่ (Admin) ใช้ก่อน ถ้าไม่ได้ตั้งจะใช้ค่าจาก env และถ้า env ไม่มีจะใช้ค่า default ของระบบ กด Reset เพื่อกลับไปใช้ env
                </p>
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {list && !list.ingestion_reachable ? (
                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                    ติดต่อ ingestion service ไม่ได้ ({list.ingestion_error}) จึงไม่เห็นค่าจาก env ค่าที่บันทึกจะมีผลเมื่อ service อ่าน config รอบถัดไป
                </p>
            ) : null}
            {list && !list.encryption_ready ? (
                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">CONFIG_ENCRYPTION_KEY ยังไม่ได้ตั้งที่ core-api จึงบันทึก secret ไม่ได้</p>
            ) : null}
            {list?.problems?.length ? (
                <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                    <p className="font-medium">ingestion service ข้ามค่าเหล่านี้:</p>
                    <ul className="list-disc pl-5">
                        {list.problems.map((problem) => (
                            <li key={problem}>{problem}</li>
                        ))}
                    </ul>
                </div>
            ) : null}

            {[...groups.entries()].map(([group, entries]) => (
                <section key={group} className="space-y-2">
                    <h2 className="font-semibold">{GROUP_LABEL[group] ?? group}</h2>
                    <ul className="divide-y rounded-lg border bg-background">
                        {entries.map((entry) => (
                            <ConfigRow key={entry.key} entry={entry} onChanged={load} />
                        ))}
                    </ul>
                </section>
            ))}

            <section className="space-y-2">
                <h2 className="font-semibold">ประวัติการแก้ไข</h2>
                {audit.length === 0 ? (
                    <p className="text-sm text-muted-foreground">ยังไม่มีการแก้ไข</p>
                ) : (
                    <ul className="divide-y rounded-lg border bg-background text-sm">
                        {audit.map((row) => (
                            <li key={row.id} className="flex flex-wrap gap-x-3 px-3 py-2">
                                <span className="text-muted-foreground">{formatTime(row.at)}</span>
                                <span className="font-mono">{row.key}</span>
                                <span>{row.action === "reset" ? "reset to env" : "set"}</span>
                                <span className="text-muted-foreground">{row.actor ?? "-"}</span>
                                {row.value_fingerprint ? <span className="font-mono text-xs text-muted-foreground">#{row.value_fingerprint}</span> : null}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

function ConfigRow({ entry, onChanged }: { entry: ConfigEntry; onChanged: () => Promise<void> }) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

    function startEdit() {
        // Secrets are write-only: the field starts empty, never with the old value.
        setValue(entry.secret ? "" : entry.value ?? "");
        setMessage(null);
        setEditing(true);
    }

    async function run(action: () => Promise<void>) {
        setBusy(true);
        setMessage(null);
        try {
            await action();
        } catch (err) {
            setMessage({ tone: "error", text: (err as Error).message });
        } finally {
            setBusy(false);
        }
    }

    const save = () =>
        run(async () => {
            const res = await adminFetch<{ state: "applied" | "pending" }>(`configs/${entry.key}`, { method: "PUT", body: { value } });
            setEditing(false);
            setValue("");
            await onChanged();
            setMessage({ tone: "ok", text: res.state === "applied" ? "บันทึกและใช้งานแล้ว" : "บันทึกแล้ว จะมีผลเมื่อ ingestion service อ่าน config รอบถัดไป" });
        });

    const test = () =>
        run(async () => {
            const res = await adminFetch<{ ok: boolean; message: string }>(`configs/${entry.key}/test`, { method: "POST", body: { value } });
            setMessage({ tone: res.ok ? "ok" : "error", text: res.message });
        });

    const reset = () =>
        run(async () => {
            await adminFetch(`configs/${entry.key}`, { method: "DELETE" });
            await onChanged();
            setMessage({ tone: "ok", text: "กลับไปใช้ค่า env แล้ว" });
        });

    return (
        <li className="space-y-2 px-3 py-3 text-sm">
            <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                    <div className="font-medium">{entry.label}</div>
                    <div className="font-mono text-xs text-muted-foreground">{entry.key}</div>
                </div>
                <div className="flex min-w-0 flex-col items-end gap-1 text-right">
                    <span className="flex items-center gap-1">
                        {entry.source ? <StatusBadge value={entry.source} /> : null}
                        {entry.pending ? <StatusBadge value="pending" className="bg-amber-100 text-amber-800" /> : null}
                    </span>
                    <span className="max-w-xs truncate font-mono text-xs" title={entry.value ?? ""}>
                        {entry.value ?? "-"}
                    </span>
                    {entry.source === "admin" ? (
                        <span className="text-xs text-muted-foreground">
                            env: {entry.env_value || "-"} / แก้โดย {entry.updated_by ?? "-"} {formatTime(entry.updated_at)}
                        </span>
                    ) : null}
                </div>
            </div>

            {editing ? (
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type={entry.secret ? "password" : "text"}
                        autoComplete="off"
                        placeholder={entry.secret ? "ใส่ค่าใหม่ (ค่าเดิมจะไม่แสดง)" : entry.env_value ?? ""}
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 font-mono text-sm"
                    />
                    <Button size="sm" variant="outline" disabled={busy || !value} onClick={test}>
                        Test
                    </Button>
                    <Button size="sm" disabled={busy || !value} onClick={save}>
                        Save
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
                        ยกเลิก
                    </Button>
                </div>
            ) : (
                <div className="flex gap-2">
                    <Button size="xs" variant="outline" onClick={startEdit}>
                        Edit
                    </Button>
                    {entry.source === "admin" ? (
                        <Button size="xs" variant="ghost" disabled={busy} onClick={reset}>
                            Reset to env
                        </Button>
                    ) : null}
                </div>
            )}

            {message ? <p className={message.tone === "ok" ? "text-xs text-emerald-700" : "text-xs text-red-700"}>{message.text}</p> : null}
        </li>
    );
}
