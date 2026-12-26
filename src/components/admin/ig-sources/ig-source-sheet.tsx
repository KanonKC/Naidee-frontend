"use client";

import { useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { adminFetch } from "@/lib/admin/api";
import { isIgUsername, normalizeIgUsername, type IgSource } from "@/lib/admin/ig-sources";
import { formatDateTime, formatRelative } from "@/components/admin/format";

const FIELD =
    "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-red-500";

export function IgSourceSheet({ source, onClose, onChanged }: { source: IgSource | null; onClose: () => void; onChanged: () => void }) {
    return (
        <Sheet open={source !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
                {source ? <SourceEditor key={source.id} source={source} onChanged={onChanged} /> : null}
            </SheetContent>
        </Sheet>
    );
}

function SourceEditor({ source, onChanged }: { source: IgSource; onChanged: () => void }) {
    const [form, setForm] = useState({ username: source.username, display_name: source.display_name ?? "", is_active: source.is_active });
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
    const displayName = form.display_name.trim() || null;
    const changes = {
        ...(renamed ? { username } : {}),
        ...(displayName !== source.display_name ? { display_name: displayName } : {}),
        ...(form.is_active !== source.is_active ? { is_active: form.is_active } : {})
    };
    const dirty = Object.keys(changes).length > 0;

    async function save() {
        setBusy(true);
        setMessage(null);
        try {
            const { data } = await adminFetch<{ data: IgSource }>(`ig-sources/${source.id}`, { method: "PATCH", body: changes });
            setForm({ username: data.username, display_name: data.display_name ?? "", is_active: data.is_active });
            setMessage({ ok: true, text: "บันทึกแล้ว" });
            onChanged();
        } catch (err) {
            setMessage({ ok: false, text: (err as Error).message });
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <SheetHeader className="border-b pr-12">
                <SheetTitle className="truncate">@{source.username}</SheetTitle>
                <SheetDescription>
                    <a href={`https://www.instagram.com/${encodeURIComponent(source.username)}/`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                        เปิดใน Instagram <ExternalLinkIcon className="size-3" />
                    </a>
                </SheetDescription>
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
                            {renamed ? `จะบันทึกเป็น @${username} โพสต์เดิม ${source.post_count} โพสต์ยังอยู่กับบัญชีนี้` : "วางลิงก์โปรไฟล์ได้เลย ต้องเป็นบัญชี Business หรือ Creator"}
                        </span>
                    ) : (
                        <span className="block text-xs text-red-700">ใช้ได้เฉพาะ a-z, 0-9, จุด และขีดล่าง ไม่เกิน 30 ตัว</span>
                    )}
                </label>

                <label className="block space-y-1.5">
                    <span className="block text-sm font-medium">ชื่อที่แสดง</span>
                    <input value={form.display_name} onChange={(event) => set({ display_name: event.target.value })} maxLength={255} className={FIELD} />
                </label>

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
                    {busy ? "กำลังบันทึก..." : "บันทึก"}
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

function Info({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex gap-4 px-3 py-2 text-sm">
            <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 flex-1">{children}</dd>
        </div>
    );
}
