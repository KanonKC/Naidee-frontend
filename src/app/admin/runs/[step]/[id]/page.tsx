"use client";

import Link from "next/link";
import { use } from "react";
import { adminFetch, Run, RunLog, Step, STEP_LABEL, STEPS } from "@/lib/admin/api";
import { usePoll } from "@/components/admin/use-poll";
import { StatusBadge } from "@/components/admin/status-badge";
import { Counters } from "@/components/admin/runs-table";
import { RunLlmCalls } from "@/components/admin/llm-calls";
import { LogValue } from "@/components/admin/json-view";
import { formatDuration, formatTime, ROUTER_LABEL } from "@/components/admin/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface RunDetail {
    run: Run;
    logs: RunLog[];
    llm_calls: { result: string; count: number; input_tokens: number; output_tokens: number }[];
}

export default function AdminRunPage({ params }: PageProps<"/admin/runs/[step]/[id]">) {
    const { step: rawStep, id } = use(params);
    const step = (STEPS as string[]).includes(rawStep) ? (rawStep as Step) : null;
    const { data, error } = usePoll<RunDetail>(
        () => adminFetch<RunDetail>(`runs/${rawStep}/${id}`),
        (detail) => detail.run.open
    );

    if (!step) return <p className="text-sm text-red-700">ไม่รู้จัก step นี้</p>;
    if (error) return <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>;
    if (!data) return <p className="text-sm text-muted-foreground">กำลังโหลด...</p>;

    const { run, logs, llm_calls: callCounts } = data;
    const tokensIn = callCounts.reduce((sum, row) => sum + row.input_tokens, 0);
    const tokensOut = callCounts.reduce((sum, row) => sum + row.output_tokens, 0);

    return (
        <div className="space-y-6">
            <div>
                <Link href="/admin/runs" className="text-sm text-primary hover:underline">
                    ← Run history
                </Link>
                <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold">
                    {STEP_LABEL[step]} run #{run.id}
                    <StatusBadge value={run.status} />
                    {run.stale ? <StatusBadge value="stale" /> : null}
                </h1>
            </div>

            <Card>
                <CardContent className="grid gap-3 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="เริ่ม" value={formatTime(run.started_at)} />
                    <Field label="จบ" value={run.finished_at ? formatTime(run.finished_at) : "ยังไม่จบ"} />
                    <Field label="ใช้เวลา" value={formatDuration(run.duration_ms)} />
                    <Field label="สั่งโดย" value={run.trigger === "cron" ? "cron" : run.triggered_by ?? "manual"} />
                    {run.batch_id ? <Field label="Batch" value={run.batch_id} /> : null}
                    {run.router ? <Field label="วิธีคำนวณ" value={ROUTER_LABEL[run.router] ?? run.router} /> : null}
                    <div className="sm:col-span-2 lg:col-span-3">
                        <div className="text-xs text-muted-foreground">ผลลัพธ์</div>
                        <Counters counters={run.counters} />
                    </div>
                    {run.error ? (
                        <p className="rounded-md bg-red-50 p-2 text-red-700 sm:col-span-2 lg:col-span-4">
                            <LogValue label="Error ของรัน" value={run.error} />
                        </p>
                    ) : null}
                </CardContent>
            </Card>

            {step === "filter" || step === "processing" || step === "food" ? (
                <section className="space-y-2">
                    <h2 className="font-semibold">LLM calls</h2>
                    <div className="flex flex-wrap gap-2 text-xs">
                        {callCounts.map((row) => (
                            <span key={row.result} className="flex items-center gap-1">
                                <StatusBadge value={row.result} /> {row.count}
                            </span>
                        ))}
                        {callCounts.length > 0 ? (
                            <span className="text-muted-foreground">
                                tokens {tokensIn.toLocaleString()} in, {tokensOut.toLocaleString()} out
                            </span>
                        ) : null}
                    </div>
                    <RunLlmCalls step={step} runId={run.id} />
                </section>
            ) : null}

            <Card>
                <CardHeader>
                    <CardTitle>Log ({logs.length})</CardTitle>
                </CardHeader>
                <CardContent>
                    {logs.length === 0 ? (
                        <p className="text-sm text-muted-foreground">ไม่มี log (รันก่อนเปิดระบบ log หรือยังไม่มีข้อความ)</p>
                    ) : (
                        <ol className="space-y-1 font-mono text-xs">
                            {logs.map((log) => (
                                <li key={log.id} className="flex flex-wrap items-start gap-2 border-b py-1 last:border-0">
                                    <span className="text-muted-foreground">{formatTime(log.at)}</span>
                                    <StatusBadge value={log.level} />
                                    <span className="font-medium">{log.message}</span>
                                    {log.data ? <LogValue label={log.message} value={log.data} className="text-muted-foreground" /> : null}
                                    {log.error ? <LogValue label={`Error: ${log.message}`} value={log.error} className="text-red-700" /> : null}
                                </li>
                            ))}
                        </ol>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="break-all">{value}</div>
        </div>
    );
}
