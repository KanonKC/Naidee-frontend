"use client";

import Link from "next/link";
import { Run, STEP_LABEL } from "@/lib/admin/api";
import { StatusBadge } from "./status-badge";
import { LogValue } from "./json-view";
import { COUNTER_LABEL, formatDuration, formatTime } from "./format";

export function RunsTable({ runs }: { runs: Run[] }) {
    if (runs.length === 0) {
        return <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีรัน</p>;
    }
    return (
        <div className="overflow-x-auto rounded-lg border bg-background">
            <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                        <th className="px-3 py-2">Step</th>
                        <th className="px-3 py-2">Run</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Started</th>
                        <th className="px-3 py-2">Duration</th>
                        <th className="px-3 py-2">By</th>
                        <th className="px-3 py-2">Result</th>
                    </tr>
                </thead>
                <tbody>
                    {runs.map((run) => (
                        <tr key={`${run.step}-${run.id}`} className="border-t hover:bg-muted/30">
                            <td className="px-3 py-2 font-medium">{STEP_LABEL[run.step]}</td>
                            <td className="px-3 py-2">
                                <Link className="text-primary hover:underline" href={`/admin/runs/${run.step}/${run.id}`}>
                                    #{run.id}
                                </Link>
                            </td>
                            <td className="px-3 py-2">
                                <span className="flex gap-1">
                                    <StatusBadge value={run.status} />
                                    {run.stale ? <StatusBadge value="stale" /> : null}
                                </span>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">{formatTime(run.started_at)}</td>
                            <td className="px-3 py-2 whitespace-nowrap">{formatDuration(run.duration_ms)}</td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">{run.trigger === "cron" ? "cron" : run.triggered_by ?? "manual"}</td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">
                                {run.error ? (
                                    <LogValue label={`Error ของ ${STEP_LABEL[run.step]} run #${run.id}`} value={run.error} className="block max-w-xs text-red-700" />
                                ) : (
                                    <Counters counters={run.counters} />
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function Counters({ counters }: { counters: Record<string, number> }) {
    return (
        <span className="flex flex-wrap gap-x-2">
            {Object.entries(counters).map(([key, value]) => (
                <span key={key} className="whitespace-nowrap">
                    {value} {COUNTER_LABEL[key] ?? key}
                </span>
            ))}
        </span>
    );
}
