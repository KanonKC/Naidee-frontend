"use client";

import { useState } from "react";
import { ExternalLinkIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { adminFetch } from "@/lib/admin/api";
import { igSourceError, isIgUsername, KIND_LABEL, normalizeIgUsername, type IgSource, type IgSourceKind } from "@/lib/admin/ig-sources";
import { IgAvatar } from "@/components/admin/ig-sources/ig-avatar";
import { formatDateTime, formatRelative } from "@/components/admin/format";

const FIELD =
    "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-red-500";

const USERNAME_RULE = "ใช้ได้เฉพาะ a-z, 0-9, จุด และขีดล่าง ไม่เกิน 30 ตัว";

/** Edits `source`, or adds a new one when it is "new". */
export function IgSourceSheet({ source, onClose, onChanged, onCreated }: { source: IgSource | "new" | null; onClose: () => void; onChanged: () => void; onCreated: (source: IgSource) => void }) {
    return (
        <Sheet open={source !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
                {source === "new" ? <SourceCreator onCreated={onCreated} /> : source ? <SourceEditor key={source.id} source={source} onChanged={onChanged} /> : null}
            </SheetContent>
        </Sheet>
    );
}

function SourceCreator({ onCreated }: { onCreated: (source: IgSource) => void }) {
    const [form, setForm] = useState({ username: "", kind: "event" as IgSourceKind, is_active: true });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const set = (change: Partial<typeof form>) => {
        setError(null);
        setForm((current) => ({ ...current, ...change }));
    };

    const username = normalizeIgUsername(form.username);
    const valid = isIgUsername(username);
    const badUsername = form.username.trim() !== "" && !valid;

    async function add() {
        setBusy(true);
        setError(null);
        try {
            const body = { username, is_active: form.is_active, ...(form.kind !== "event" ? { kind: form.kind } : {}) };
            const { data } = await adminFetch<{ data: IgSource }>("ig-sources", { method: "POST", body });
            onCreated(data);
        } catch (err) {
            setError(igSourceError(err));
            setBusy(false);
        }
    }

    return (
        <>
            <SheetHeader className="border-b pr-12">
                <SheetTitle>เพิ่ม IG source</SheetTitle>
                <SheetDescription>ใส่แค่ username ระบบจะเช็กกับ Instagram แล้วดึงชื่อกับรูปโปรไฟล์มาให้ ต้องเป็นบัญชี Business หรือ Creator</SheetDescription>
            </SheetHeader>

            <form
                id="ig-source-form"
                className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!busy && valid) void add();
                }}
            >
                <label className="block space-y-1.5">
                    <span className="block text-sm font-medium">Username</span>
                    <input
                        value={form.username}
                        onChange={(event) => set({ username: event.target.value })}
                        aria-invalid={badUsername}
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={255}
                        placeholder="bacc_bangkok"
                        className={FIELD}
                    />
                    {badUsername ? (
                        <span className="block text-xs text-red-700">{USERNAME_RULE}</span>
                    ) : (
                        <span className="block text-xs text-muted-foreground">{valid && username !== form.username ? `จะบันทึกเป็น @${username}` : "วางลิงก์โปรไฟล์ได้เลย"}</span>
                    )}
                </label>

                <KindField value={form.kind} onChange={(kind) => set({ kind })} />

                <label className="flex items-start gap-3 rounded-md border p-3">
                    <input type="checkbox" checked={form.is_active} onChange={(event) => set({ is_active: event.target.checked })} className="mt-0.5 size-4 accent-primary" />
                    <span className="space-y-0.5">
                        <span className="block text-sm font-medium">เปิดใช้งาน</span>
                        <span className="block text-xs text-muted-foreground">{form.is_active ? form.kind === "food" ? "ดึงโพสต์เมื่อกด Run Food ที่ Dashboard" : "เริ่มดึงโพสต์ตั้งแต่ ingest รอบถัดไป" : "เพิ่มไว้ก่อน ยังไม่ดึงโพสต์"}</span>
                    </span>
                </label>
            </form>

            <div className="flex items-center gap-3 border-t p-4">
                <Button type="submit" form="ig-source-form" size="lg" disabled={busy || !valid}>
                    {busy ? "กำลังตรวจสอบ..." : "Verify และเพิ่ม"}
                </Button>
                {error ? (
                    <p role="alert" className="min-w-0 text-sm break-words text-red-700">
                        {error}
                    </p>
                ) : null}
            </div>
        </>
    );
}

function SourceEditor({ source, onChanged }: { source: IgSource; onChanged: () => void }) {
    const [form, setForm] = useState({ username: source.username, kind: source.kind ?? "event", is_active: source.is_active });
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

    const set = (change: Partial<typeof form>) => {
        setMessage(null);
        setForm((current) => ({ ...current, ...change }));
    };

    // An untouched username is left alone, even one saved before the format was checked.
    const username = form.username === source.username ? source.username : normalizeIgUsername(form.username);
    const renamed = username !== source.username;
    const valid = !renamed || isIgUsername(username);
    const changes = {
        ...(renamed ? { username } : {}),
        ...(form.kind !== (source.kind ?? "event") ? { kind: form.kind } : {}),
        ...(form.is_active !== source.is_active ? { is_active: form.is_active } : {})
    };
    const dirty = Object.keys(changes).length > 0;

    async function save() {
        setBusy(true);
        setMessage(null);
        try {
            const { data } = await adminFetch<{ data: IgSource }>(`ig-sources/${source.id}`, { method: "PATCH", body: changes });
            setForm({ username: data.username, kind: data.kind ?? "event", is_active: data.is_active });
            setMessage({ ok: true, text: "บันทึกแล้ว" });
            onChanged();
        } catch (err) {
            setMessage({ ok: false, text: igSourceError(err) });
        } finally {
            setBusy(false);
        }
    }

    async function refreshProfile() {
        setBusy(true);
        setMessage(null);
        try {
            await adminFetch(`ig-sources/${source.id}/refresh-profile`, { method: "POST" });
            setMessage({ ok: true, text: "อัปเดตชื่อและรูปแล้ว" });
            onChanged();
        } catch (err) {
            setMessage({ ok: false, text: igSourceError(err) });
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <SheetHeader className="border-b pr-12">
                <div className="flex items-center gap-3">
                    <IgAvatar source={source} className="size-14 text-xl" />
                    <div className="min-w-0 space-y-0.5">
                        <SheetTitle className="truncate">{source.display_name ?? `@${source.username}`}</SheetTitle>
                        <SheetDescription>
                            <a href={`https://www.instagram.com/${encodeURIComponent(source.username)}/`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                                @{source.username} <ExternalLinkIcon className="size-3" />
                            </a>
                        </SheetDescription>
                        <button type="button" disabled={busy} onClick={() => void refreshProfile()} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline disabled:opacity-60">
                            <RefreshCwIcon className="size-3" /> ดึงชื่อและรูปจาก Instagram ใหม่
                        </button>
                    </div>
                </div>
            </SheetHeader>

            <form
                id="ig-source-form"
                className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!busy && valid && dirty) void save();
                }}
            >
                <label className="block space-y-1.5">
                    <span className="block text-sm font-medium">Username</span>
                    <input
                        value={form.username}
                        onChange={(event) => set({ username: event.target.value })}
                        aria-invalid={!valid}
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={255}
                        className={FIELD}
                    />
                    {valid ? (
                        <span className="block text-xs text-muted-foreground">
                            {renamed ? `จะเช็ก @${username} กับ Instagram แล้วเปลี่ยนชื่อกับรูปให้ โพสต์เดิม ${source.post_count} โพสต์ยังอยู่กับบัญชีนี้` : "วางลิงก์โปรไฟล์ได้เลย ต้องเป็นบัญชี Business หรือ Creator"}
                        </span>
                    ) : (
                        <span className="block text-xs text-red-700">{USERNAME_RULE}</span>
                    )}
                </label>

                <KindField value={form.kind} onChange={(kind) => set({ kind })} lockedBy={source.post_count} />

                <label className="flex items-start gap-3 rounded-md border p-3">
                    <input type="checkbox" checked={form.is_active} onChange={(event) => set({ is_active: event.target.checked })} className="mt-0.5 size-4 accent-primary" />
                    <span className="space-y-0.5">
                        <span className="block text-sm font-medium">เปิดใช้งาน</span>
                        <span className="block text-xs text-muted-foreground">
                            {form.is_active && !source.is_active ? "เมื่อบันทึก จะล้าง error และเริ่มนับความล้มเหลวใหม่จาก 0" : "ถ้าปิด ระบบจะไม่ดึงโพสต์ใหม่ แต่โพสต์และ event เดิมยังอยู่"}
                        </span>
                    </span>
                </label>

                <section className="space-y-2">
                    <h3 className="text-sm font-medium">สถานะการดึงข้อมูล</h3>
                    <dl className="divide-y rounded-md border">
                        <Info label="ดึงสำเร็จล่าสุด">{source.last_synced_at ? `${formatDateTime(source.last_synced_at)} (${formatRelative(source.last_synced_at)})` : "ยังไม่เคย"}</Info>
                        <Info label="ล้มเหลวติดกัน">
                            <span className={source.consecutive_failures > 0 ? "font-medium text-red-700" : undefined}>{source.consecutive_failures} ครั้ง</span>
                        </Info>
                        <Info label="Error ล่าสุด">
                            {source.last_error ? <span className="font-mono text-xs break-words whitespace-pre-wrap text-red-700">{source.last_error}</span> : "ไม่มี"}
                        </Info>
                        <Info label="โพสต์ที่เก็บไว้">{source.post_count}</Info>
                        <Info label="เพิ่มเมื่อ">{formatDateTime(source.created_at)}</Info>
                        <Info label="แก้ไขล่าสุด">{formatDateTime(source.updated_at)}</Info>
                        <Info label="id">{source.id}</Info>
                    </dl>
                </section>
            </form>

            <div className="flex items-center gap-3 border-t p-4">
                <Button type="submit" form="ig-source-form" size="lg" disabled={busy || !valid || !dirty}>
                    {busy ? "กำลังทำงาน..." : renamed ? "Verify และบันทึก" : "บันทึก"}
                </Button>
                {message ? (
                    <p role="status" className={`min-w-0 text-sm break-words ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
                        {message.text}
                    </p>
                ) : null}
            </div>
        </>
    );
}

/** Which map the posts go to. `lockedBy` is the number of posts already read as one kind. */
function KindField({ value, onChange, lockedBy = 0 }: { value: IgSourceKind; onChange: (kind: IgSourceKind) => void; lockedBy?: number }) {
    return (
        <label className="block space-y-1.5">
            <span className="block text-sm font-medium">ประเภท</span>
            <select value={value} disabled={lockedBy > 0} onChange={(event) => onChange(event.target.value as IgSourceKind)} className={`${FIELD} disabled:opacity-60`}>
                {(Object.keys(KIND_LABEL) as IgSourceKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                        {KIND_LABEL[kind]}
                    </option>
                ))}
            </select>
            <span className="block text-xs text-muted-foreground">
                {lockedBy > 0 ? "เปลี่ยนไม่ได้แล้ว เพราะมีโพสต์ที่ดึงมาแล้ว" : value === "food" ? "ร้านในโพสต์ไปอยู่บนแผนที่ของกิน ดึงเมื่อกด Run Food เท่านั้น" : "โพสต์ผ่าน Filter และ Process เป็น event บนแผนที่หลัก"}
            </span>
        </label>
    );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex gap-4 px-3 py-2 text-sm">
            <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 flex-1">{children}</dd>
        </div>
    );
}
