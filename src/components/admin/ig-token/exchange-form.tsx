"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminFetch } from "@/lib/admin/api";
import { exchangeError, ExchangedToken } from "@/lib/admin/ig-token";
import { CopyButton } from "@/components/admin/copy-button";
import { formatDateTime } from "@/components/admin/format";

const masked = (token: string) => `••••••••••••${token.slice(-4)}`;

/** Both tokens live only in this component's state: leaving the page forgets them. */
export function ExchangeForm({ ready, canSave, onSaved }: { ready: boolean; canSave: boolean; onSaved: () => void }) {
    const [token, setToken] = useState("");
    const [result, setResult] = useState<ExchangedToken | null>(null);
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState<"exchange" | "save" | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState<"applied" | "pending" | null>(null);

    async function run(kind: "exchange" | "save", action: () => Promise<void>) {
        setBusy(kind);
        setError(null);
        try {
            await action();
        } catch (err) {
            setError(exchangeError(err));
        } finally {
            setBusy(null);
        }
    }

    const exchange = () =>
        run("exchange", async () => {
            setResult(null);
            setSaved(null);
            setVisible(false);
            setResult(await adminFetch<ExchangedToken>("ig-token/exchange", { method: "POST", body: { token } }));
            setToken("");
        });

    const save = (value: string) =>
        run("save", async () => {
            const res = await adminFetch<{ state: "applied" | "pending" }>("configs/IG_ACCESS_TOKEN", { method: "PUT", body: { value } });
            setSaved(res.state);
            onSaved();
        });

    return (
        <div className="space-y-4 rounded-lg border bg-background p-4 text-sm">
            <form
                className="space-y-1.5"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (ready && !busy && token.trim()) void exchange();
                }}
            >
                <label htmlFor="short-token" className="font-medium">
                    Token จาก Graph API Explorer
                </label>
                <div className="flex gap-2">
                    <input
                        id="short-token"
                        type="password"
                        autoComplete="new-password"
                        spellCheck={false}
                        placeholder="วาง token ที่นี่"
                        value={token}
                        onChange={(event) => setToken(event.target.value)}
                        className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                    />
                    <Button type="submit" size="lg" disabled={!ready || busy !== null || !token.trim()}>
                        {busy === "exchange" ? "กำลังแลก..." : "Get token"}
                    </Button>
                </div>
                {!ready ? (
                    <p className="text-amber-800">
                        ต้องตั้ง App ID และ App Secret ใน{" "}
                        <a href="#meta-app" className="font-medium underline underline-offset-2">
                            ส่วน Meta app ด้านล่าง
                        </a>{" "}
                        ก่อน
                    </p>
                ) : null}
            </form>

            {error ? (
                <p role="alert" className="rounded-md bg-red-50 p-2.5 break-words text-red-700">
                    {error}
                </p>
            ) : null}

            {result ? (
                <div className="space-y-3 rounded-md border border-primary/40 p-3" data-testid="new-token">
                    <div>
                        <div className="flex items-center gap-1">
                            <h3 className="mr-auto font-medium">Token ใหม่</h3>
                            <CopyButton text={result.access_token} />
                            <Button type="button" size="icon-sm" variant="ghost" aria-label={visible ? "ซ่อน token" : "แสดง token"} onClick={() => setVisible(!visible)}>
                                {visible ? <EyeOffIcon /> : <EyeIcon />}
                            </Button>
                        </div>
                        <p className="font-mono text-[13px] break-all">{visible ? result.access_token : masked(result.access_token)}</p>
                        <p className="text-xs text-muted-foreground">{result.expires_at ? `ใช้ได้ถึง ${formatDateTime(result.expires_at)}` : "Meta ไม่ได้แจ้งวันหมดอายุ"}</p>
                    </div>

                    {result.missing_permissions?.length ? (
                        <p className="rounded-md bg-amber-50 p-2.5 text-amber-900">
                            Token นี้ขาดสิทธิ์ <span className="font-mono text-[13px]">{result.missing_permissions.join(", ")}</span> จึงอาจดึงโพสต์ไม่ได้ กลับไปเพิ่มสิทธิ์ใน Graph API Explorer แล้วแลกใหม่
                        </p>
                    ) : null}

                    {saved ? (
                        <p role="status" className="text-emerald-700">
                            {saved === "applied" ? "ตั้งเป็น IG_ACCESS_TOKEN และใช้งานแล้ว ดูผลตรวจได้ที่ด้านบน" : "บันทึกแล้ว จะมีผลเมื่อ ingestion service อ่าน config รอบถัดไป"}
                        </p>
                    ) : (
                        <div className="space-y-1.5">
                            <Button type="button" size="lg" disabled={!canSave || busy !== null} onClick={() => void save(result.access_token)}>
                                {busy === "save" ? "กำลังบันทึก..." : "ใช้เป็น IG_ACCESS_TOKEN เลย"}
                            </Button>
                            <p className="text-xs text-muted-foreground">แทนที่ token ที่ใช้อยู่ทันที ไม่ต้องแก้ .env หรือ deploy ใหม่</p>
                        </div>
                    )}
                </div>
            ) : null}
        </div>
    );
}
