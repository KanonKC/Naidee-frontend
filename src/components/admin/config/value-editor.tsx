"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminFetch, ConfigEntry } from "@/lib/admin/api";

/** Keys core-api can try against the real service before they are saved. */
const TESTABLE = new Set(["IG_ACCESS_TOKEN", "ANTHROPIC_API_KEY", "TYPESAFE_API_KEY", "GOOGLE_CHAT_WEBHOOK_URL"]);

const HINT: Partial<Record<NonNullable<ConfigEntry["type"]>, string>> = {
    duration: "เช่น 30s, 5m, 2h หรือ 1h30m",
    cron: "นาที ชั่วโมง วันที่ เดือน วันในสัปดาห์ (เวลาไทย) เช่น */20 * * * * คือทุก 20 นาที",
    url: "ขึ้นต้นด้วย http:// หรือ https://"
};

const FIELD = "h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30";

export function ValueEditor({ entry, onCancel, onSaved }: { entry: ConfigEntry; onCancel: () => void; onSaved: (state: "applied" | "pending") => Promise<void> }) {
    // A secret is never prefilled: the field is for the new value only.
    const [value, setValue] = useState(entry.secret ? "" : entry.value ?? "");
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

    const id = `edit-${entry.key}`;
    const options = entry.type === "boolean" ? ["true", "false"] : entry.options;
    const empty = !value.trim() && !entry.allow_empty;
    const unchanged = !entry.secret && entry.source === "admin" && value.trim() === entry.value;
    const hint = entry.allow_empty ? "เว้นว่างได้" : entry.type ? HINT[entry.type] : null;

    async function run(action: () => Promise<void>) {
        setBusy(true);
        setMessage(null);
        try {
            await action();
        } catch (err) {
            setMessage({ ok: false, text: (err as Error).message });
        } finally {
            setBusy(false);
        }
    }

    const save = () =>
        run(async () => {
            const res = await adminFetch<{ state: "applied" | "pending" }>(`configs/${entry.key}`, { method: "PUT", body: { value } });
            await onSaved(res.state);
        });

    const test = () =>
        run(async () => {
            const res = await adminFetch<{ ok: boolean; message: string }>(`configs/${entry.key}/test`, { method: "POST", body: { value } });
            setMessage({ ok: res.ok, text: res.message });
        });

    return (
        <form
            className="space-y-2 rounded-md border bg-muted/40 p-3"
            onSubmit={(event) => {
                event.preventDefault();
                if (!busy && !empty && !unchanged) void save();
            }}
        >
            <label htmlFor={id} className="text-xs font-medium">
                ค่าใหม่ของ <span className="font-mono">{entry.key}</span>
            </label>
            <div className="flex items-center gap-2">
                {options ? (
                    <select id={id} value={value} onChange={(event) => setValue(event.target.value)} className={FIELD}>
                        {options.includes(value) ? null : <option value={value}>{value || "เลือกค่า"}</option>}
                        {options.map((option) => (
                            <option key={option} value={option}>
                                {entry.type === "boolean" ? (option === "true" ? "เปิด (true)" : "ปิด (false)") : option}
                            </option>
                        ))}
                    </select>
                ) : (
                    <input
                        id={id}
                        autoFocus
                        type={entry.secret && !visible ? "password" : "text"}
                        inputMode={entry.type === "number" ? "decimal" : undefined}
                        autoComplete={entry.secret ? "new-password" : "off"}
                        spellCheck={false}
                        placeholder={entry.secret ? "วางค่าใหม่ที่นี่" : entry.env_value ?? ""}
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        className={`${FIELD} font-mono`}
                    />
                )}
                {entry.unit ? <span className="text-xs text-muted-foreground">{entry.unit}</span> : null}
                {entry.secret ? (
                    <Button type="button" size="icon" variant="ghost" aria-label={visible ? "ซ่อนค่าที่พิมพ์" : "แสดงค่าที่พิมพ์"} onClick={() => setVisible(!visible)}>
                        {visible ? <EyeOffIcon /> : <EyeIcon />}
                    </Button>
                ) : null}
            </div>
            {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
            {message ? (
                <p role="status" className={message.ok ? "text-xs break-words text-emerald-700" : "text-xs break-words text-red-700"}>
                    {message.text}
                </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy || empty || unchanged}>
                    บันทึก
                </Button>
                {TESTABLE.has(entry.key) ? (
                    <Button type="button" variant="outline" disabled={busy || empty} onClick={test}>
                        ทดสอบก่อนบันทึก
                    </Button>
                ) : null}
                <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
                    ยกเลิก
                </Button>
            </div>
        </form>
    );
}
