"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfigAuditRow } from "@/lib/admin/api";
import { formatTime } from "@/components/admin/format";

const ACTION: Record<string, string> = {
    set: "ตั้งค่า",
    reset: "กลับไปใช้ Default",
    reveal: "ดูค่า secret (Admin)",
    reveal_default: "ดูค่า secret (Default)"
};
const FIRST = 10;

export function AuditList({ rows }: { rows: ConfigAuditRow[] }) {
    const [all, setAll] = useState(false);
    if (rows.length === 0) return <p className="text-sm text-muted-foreground">ยังไม่มีประวัติ</p>;

    return (
        <div className="space-y-2">
            <ul className="divide-y rounded-lg border bg-background text-sm">
                {(all ? rows : rows.slice(0, FIRST)).map((row) => (
                    <li key={row.id} className="grid gap-x-4 gap-y-0.5 px-4 py-2 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1.4fr)_5rem]">
                        <span className="text-muted-foreground tabular-nums">{formatTime(row.at)}</span>
                        <span className="font-mono text-[13px] break-all">{row.key}</span>
                        <span className="min-w-0">
                            {ACTION[row.action] ?? row.action} <span className="break-all text-muted-foreground">{row.actor ?? "-"}</span>
                        </span>
                        <span className="font-mono text-xs text-muted-foreground" title="ลายนิ้วมือของค่า ใช้เทียบว่าเป็นค่าเดียวกันหรือไม่ โดยไม่เปิดเผยค่า">
                            {row.value_fingerprint ? `#${row.value_fingerprint}` : ""}
                        </span>
                    </li>
                ))}
            </ul>
            {rows.length > FIRST ? (
                <Button size="sm" variant="ghost" onClick={() => setAll(!all)}>
                    {all ? "ย่อ" : `แสดงทั้งหมด ${rows.length} รายการ`}
                </Button>
            ) : null}
        </div>
    );
}
