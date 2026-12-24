"use client";

import { useState } from "react";
import { InfoIcon, KeyRoundIcon, PencilIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminFetch, ConfigEntry } from "@/lib/admin/api";
import { formatTime } from "@/components/admin/format";
import { ConfirmDialog } from "@/components/admin/config/confirm-dialog";
import { ValueEditor } from "@/components/admin/config/value-editor";
import { ValueTile } from "@/components/admin/config/value-tile";

const DEFAULT_TITLE: Record<string, string> = {
    env: "Default (จาก .env)",
    default: "Default (ในโค้ด เพราะ .env ไม่ได้ตั้ง)",
    unset: "Default"
};

const LATER = "บันทึกแล้ว จะมีผลเมื่อ ingestion service อ่าน config รอบถัดไป";

export function ConfigRow({ entry, onChanged }: { entry: ConfigEntry; onChanged: () => void }) {
    const [editing, setEditing] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    const overridden = entry.source === "admin";
    const supported = entry.supported !== false;
    const restart = entry.apply === "restart";
    // An override the service has not taken up leaves the default in force.
    const adminActive = overridden && !entry.pending;
    const emptyDefault = entry.env_source === null ? "ไม่ทราบ (ติดต่อ service ไม่ได้)" : entry.allow_empty ? "(ว่าง)" : "ยังไม่ได้ตั้ง";

    async function reset() {
        const res = await adminFetch<{ state: "applied" | "pending" }>(`configs/${entry.key}`, { method: "DELETE" });
        setEditing(false);
        setNotice(res.state === "pending" ? LATER : restart ? "กลับไปใช้ Default แล้ว มีผลเมื่อ service restart" : "กลับไปใช้ Default แล้ว");
        onChanged();
    }

    return (
        <li id={entry.key} className="grid scroll-mt-32 gap-x-6 gap-y-3 p-4 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <div className="min-w-0 space-y-2">
                <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="text-[15px] font-semibold">{entry.label}</h3>
                        {entry.secret ? (
                            <span className="inline-flex h-5 items-center gap-1 rounded-full bg-slate-100 px-2 text-xs font-medium text-slate-700">
                                <KeyRoundIcon className="size-3" /> Secret
                            </span>
                        ) : null}
                        {restart ? <span className="inline-flex h-5 items-center rounded-full bg-sky-100 px-2 text-xs font-medium text-sky-800">มีผลหลัง restart</span> : null}
                    </div>
                    <p className="font-mono text-xs break-all text-muted-foreground">{entry.key}</p>
                </div>
                {entry.description ? <p>{entry.description}</p> : null}
                {entry.note ? (
                    <p className="flex gap-1.5 text-[13px] text-muted-foreground">
                        <InfoIcon className="mt-1 size-3.5 shrink-0" />
                        <span>{entry.note}</span>
                    </p>
                ) : null}
                {entry.used_in?.length ? (
                    <dl className="flex gap-2 text-xs text-muted-foreground">
                        <dt className="shrink-0 font-medium">ใช้ที่</dt>
                        <dd className="min-w-0 space-y-0.5">
                            {entry.used_in.map((usage) => (
                                <div key={`${usage.stage}${usage.file}`}>
                                    {usage.service}, {usage.stage} <span className="font-mono text-[11px] break-all">{usage.file}</span>
                                </div>
                            ))}
                        </dd>
                    </dl>
                ) : null}
            </div>

            <div className="min-w-0 space-y-2">
                {overridden ? (
                    <ValueTile
                        key={`admin-${entry.updated_at}`}
                        configKey={entry.key}
                        source="admin"
                        title="Admin"
                        value={entry.value}
                        emptyText="(ว่าง)"
                        status={adminActive ? "ใช้อยู่" : "ยังไม่มีผล"}
                        active={adminActive}
                        revealable={entry.secret && Boolean(entry.value)}
                        caption={`แก้โดย ${entry.updated_by ?? "-"} ${formatTime(entry.updated_at)}`}
                        onRevealed={onChanged}
                    />
                ) : null}
                <ValueTile
                    configKey={entry.key}
                    source="default"
                    title={DEFAULT_TITLE[entry.env_source ?? "unset"]}
                    value={entry.env_value}
                    emptyText={emptyDefault}
                    status={adminActive ? null : "ใช้อยู่"}
                    active={!adminActive}
                    revealable={entry.secret && Boolean(entry.env_value)}
                    onRevealed={onChanged}
                />

                {editing ? (
                    <ValueEditor
                        entry={entry}
                        onCancel={() => setEditing(false)}
                        onSaved={async (state) => {
                            setEditing(false);
                            setNotice(state === "pending" ? LATER : restart ? "บันทึกแล้ว มีผลเมื่อ service restart" : "บันทึกและใช้งานแล้ว");
                            onChanged();
                        }}
                    />
                ) : supported ? (
                    <div className="flex flex-wrap gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            aria-label={`แก้ไข ${entry.key}`}
                            onClick={() => {
                                setNotice(null);
                                setEditing(true);
                            }}
                        >
                            <PencilIcon /> แก้ไข
                        </Button>
                        {overridden ? (
                            <Button size="sm" variant="ghost" aria-label={`กลับไปใช้ Default ของ ${entry.key}`} onClick={() => setResetting(true)}>
                                <RotateCcwIcon /> กลับไปใช้ Default
                            </Button>
                        ) : null}
                    </div>
                ) : (
                    <p className="text-xs text-amber-800">ingestion service ที่รันอยู่ยังไม่รองรับค่านี้ ต้อง deploy เวอร์ชันใหม่ก่อน</p>
                )}
                {notice ? (
                    <p role="status" className="text-xs text-emerald-700">
                        {notice}
                    </p>
                ) : null}
            </div>

            <ConfirmDialog
                open={resetting}
                onOpenChange={setResetting}
                title="กลับไปใช้ Default?"
                description={
                    <>
                        ค่า Admin ของ <span className="font-mono text-foreground">{entry.key}</span> จะถูกลบ แล้วใช้ค่า Default แทน
                        {entry.secret ? " ค่า secret ที่ลบแล้วเรียกคืนไม่ได้" : ""}
                    </>
                }
                confirmLabel="ใช้ Default"
                onConfirm={reset}
            >
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-md bg-muted p-3 text-xs">
                    <dt className="text-muted-foreground">Admin</dt>
                    <dd className="font-mono break-all">{entry.value || "(ว่าง)"}</dd>
                    <dt className="text-muted-foreground">Default</dt>
                    <dd className="font-mono break-all">{entry.env_value || emptyDefault}</dd>
                </dl>
            </ConfirmDialog>
        </li>
    );
}
