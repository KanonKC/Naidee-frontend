"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { adminFetch, Run, STEP_LABEL, STEPS } from "@/lib/admin/api";
import { RunsTable } from "@/components/admin/runs-table";

const STATUSES = ["running", "submitted", "polling", "success", "partial", "completed", "failed"];

export default function AdminRunsPage() {
    const [step, setStep] = useState("");
    const [status, setStatus] = useState("");
    const [trigger, setTrigger] = useState("");
    const [runs, setRuns] = useState<Run[]>([]);
    const [nextBefore, setNextBefore] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const fetchPage = useCallback(
        (before?: string) => {
            const params = new URLSearchParams({ limit: "30" });
            if (step) params.set("step", step);
            if (status) params.set("status", status);
            if (trigger) params.set("trigger", trigger);
            if (before) params.set("before", before);
            return adminFetch<{ data: Run[]; next_before: string | null }>(`runs?${params}`);
        },
        [step, status, trigger]
    );

    useEffect(() => {
        let cancelled = false;
        fetchPage()
            .then((res) => {
                if (cancelled) return;
                setRuns(res.data);
                setNextBefore(res.next_before);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [fetchPage]);

    async function loadMore(before: string) {
        setLoading(true);
        try {
            const res = await fetchPage(before);
            setRuns((current) => [...current, ...res.data]);
            setNextBefore(res.next_before);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }

    const select = "h-8 rounded-md border bg-background px-2 text-sm";

    return (
        <div className="space-y-4">
            <h1 className="text-xl font-semibold">Run history</h1>
            <div className="flex flex-wrap gap-2">
                <select className={select} value={step} onChange={(event) => setStep(event.target.value)}>
                    <option value="">ทุก step</option>
                    {STEPS.map((value) => (
                        <option key={value} value={value}>
                            {STEP_LABEL[value]}
                        </option>
                    ))}
                </select>
                <select className={select} value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option value="">ทุก status</option>
                    {STATUSES.map((value) => (
                        <option key={value} value={value}>
                            {value}
                        </option>
                    ))}
                </select>
                <select className={select} value={trigger} onChange={(event) => setTrigger(event.target.value)}>
                    <option value="">cron + manual</option>
                    <option value="cron">cron</option>
                    <option value="manual">manual</option>
                </select>
            </div>
            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            <RunsTable runs={runs} />
            {nextBefore ? (
                <Button variant="outline" size="sm" disabled={loading} onClick={() => void loadMore(nextBefore)}>
                    โหลดเพิ่ม
                </Button>
            ) : null}
        </div>
    );
}
