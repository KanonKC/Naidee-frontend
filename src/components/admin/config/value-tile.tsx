"use client";

import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminFetch } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/admin/config/confirm-dialog";

const VISIBLE_SECONDS = 30;

/**
 * One of the two values a setting can have (the admin's or the default), and
 * whether it is the one in effect. A secret stays masked until the admin
 * confirms, then hides itself again; the full value lives only in this
 * component's state.
 */
export function ValueTile({
    configKey,
    source,
    title,
    value,
    emptyText,
    status,
    active,
    revealable,
    caption,
    onRevealed
}: {
    configKey: string;
    source: "admin" | "default";
    title: string;
    value: string | null;
    emptyText: string;
    status: string | null;
    active: boolean;
    revealable: boolean;
    caption?: string | null;
    onRevealed: () => void;
}) {
    const [asking, setAsking] = useState(false);
    const [full, setFull] = useState<string | null>(null);
    const [left, setLeft] = useState(0);
    const [copied, setCopied] = useState<"ok" | "failed" | null>(null);

    useEffect(() => {
        if (full === null) return;
        const hideAt = Date.now() + VISIBLE_SECONDS * 1000;
        const timer = setInterval(() => {
            const seconds = Math.ceil((hideAt - Date.now()) / 1000);
            if (seconds <= 0) setFull(null);
            else setLeft(seconds);
        }, 500);
        return () => clearInterval(timer);
    }, [full]);

    async function reveal() {
        const res = await adminFetch<{ value: string }>(`configs/${configKey}/reveal`, { method: "POST", body: { source } });
        setLeft(VISIBLE_SECONDS);
        setCopied(null);
        setFull(res.value);
        onRevealed();
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(full ?? "");
            setCopied("ok");
        } catch {
            setCopied("failed");
        }
    }

    const shown = full ?? value;

    return (
        <div className={cn("rounded-md border px-3 py-2", active ? "border-primary/40 bg-background" : "border-dashed bg-muted/40")} data-testid={`${configKey}-${source}`}>
            <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">{title}</span>
                {status ? (
                    <span
                        className={cn(
                            "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
                            active ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        )}
                    >
                        {status}
                    </span>
                ) : null}
                {revealable ? (
                    <Button
                        size="icon-sm"
                        variant="ghost"
                        className="ml-auto"
                        aria-label={full === null ? `ดูค่าเต็มของ ${configKey} (${title})` : `ซ่อนค่าของ ${configKey}`}
                        onClick={() => (full === null ? setAsking(true) : setFull(null))}
                    >
                        {full === null ? <EyeIcon /> : <EyeOffIcon />}
                    </Button>
                ) : null}
            </div>
            <p className={cn("mt-0.5 font-mono text-sm break-all", !shown || !active ? "text-muted-foreground" : "")}>{shown || emptyText}</p>
            {caption ? <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p> : null}
            {full !== null ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Button size="xs" variant="outline" onClick={copy}>
                        {copied === "ok" ? <CheckIcon /> : <CopyIcon />}
                        {copied === "ok" ? "คัดลอกแล้ว" : "คัดลอก"}
                    </Button>
                    <span>{copied === "failed" ? "คัดลอกไม่ได้ ให้เลือกข้อความแล้วคัดลอกเอง" : `ซ่อนเองใน ${left} วินาที`}</span>
                </div>
            ) : null}

            {revealable ? (
                <ConfirmDialog
                    open={asking}
                    onOpenChange={setAsking}
                    title="ดูค่า secret แบบเต็ม?"
                    description={
                        <>
                            <span className="font-mono text-foreground">{configKey}</span> ค่า {title} จะแสดงบนหน้าจอ {VISIBLE_SECONDS} วินาที แล้วซ่อนเอง
                            ระวังคนรอบข้างหรือการแชร์หน้าจออยู่ การดูครั้งนี้จะถูกบันทึกในประวัติพร้อมอีเมลของคุณ
                        </>
                    }
                    confirmLabel="ดูค่าเต็ม"
                    onConfirm={reveal}
                />
            ) : null}
        </div>
    );
}
