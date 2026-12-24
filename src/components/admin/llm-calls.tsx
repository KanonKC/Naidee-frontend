"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminFetch, LlmCall, Step } from "@/lib/admin/api";
import { StatusBadge } from "./status-badge";
import { JsonView, LogValue } from "./json-view";
import { formatTime } from "./format";

const RESULTS = ["succeeded", "parse_failed", "errored", "expired", "canceled", "missing"];

/** Every model request of one run, newest page last, each expandable to the raw request and response. */
export function RunLlmCalls({ step, runId }: { step: Step; runId: string }) {
    const [result, setResult] = useState("");
    const [calls, setCalls] = useState<LlmCall[]>([]);
    const [nextAfter, setNextAfter] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const fetchPage = useCallback(
        (after?: string) => {
            const params = new URLSearchParams({ limit: "50" });
            if (result) params.set("result", result);
            if (after) params.set("after", after);
            return adminFetch<{ data: LlmCall[]; next_after: string | null }>(`runs/${step}/${runId}/llm-calls?${params}`);
        },
        [step, runId, result]
    );

    useEffect(() => {
        let cancelled = false;
        fetchPage()
            .then((res) => {
                if (cancelled) return;
                setCalls(res.data);
                setNextAfter(res.next_after);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [fetchPage]);

    async function loadMore(after: string) {
        try {
            const res = await fetchPage(after);
            setCalls((current) => [...current, ...res.data]);
            setNextAfter(res.next_after);
        } catch (err) {
            setError((err as Error).message);
        }
    }

    return (
        <div className="space-y-2">
            <select className="h-8 rounded-md border bg-background px-2 text-sm" value={result} onChange={(event) => setResult(event.target.value)}>
                <option value="">ทุกผลลัพธ์</option>
                {RESULTS.map((value) => (
                    <option key={value} value={value}>
                        {value}
                    </option>
                ))}
            </select>
            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {calls.length === 0 && !error ? <p className="text-sm text-muted-foreground">ไม่มี LLM call ในรันนี้</p> : null}
            <ul className="divide-y rounded-lg border bg-background">
                {calls.map((call) => (
                    <LlmCallRow key={call.id} call={call} />
                ))}
            </ul>
            {nextAfter ? (
                <Button variant="outline" size="sm" onClick={() => void loadMore(nextAfter)}>
                    โหลดเพิ่ม
                </Button>
            ) : null}
        </div>
    );
}

export function LlmCallRow({ call, showRun }: { call: LlmCall; showRun?: boolean }) {
    const [open, setOpen] = useState(false);
    const caption = call.raw_post?.caption ?? "";

    return (
        <li className="p-3 text-sm">
            <button type="button" className="flex w-full items-start gap-2 text-left" onClick={() => setOpen(!open)}>
                {open ? <ChevronDownIcon className="mt-0.5 size-4 shrink-0" /> : <ChevronRightIcon className="mt-0.5 size-4 shrink-0" />}
                <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                        <StatusBadge value={call.result} />
                        <span className="font-medium">post #{call.raw_post_id}</span>
                        {showRun ? (
                            <span className="text-xs text-muted-foreground">
                                {call.step} run #{call.run_id}
                            </span>
                        ) : null}
                        <span className="text-xs text-muted-foreground">
                            {call.provider} / {call.model}
                            {call.input_tokens != null ? ` / ${call.input_tokens} in, ${call.output_tokens} out` : ""}
                        </span>
                    </span>
                    {caption ? <span className="mt-1 line-clamp-1 block text-xs text-muted-foreground">{caption}</span> : null}
                    {call.response_text && !open ? <span className="mt-1 line-clamp-1 block font-mono text-xs">{call.response_text}</span> : null}
                </span>
            </button>
            {open ? (
                <div className="mt-3 space-y-3 pl-6">
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span>{formatTime(call.created_at)}</span>
                        {call.batch_id ? <span>batch {call.batch_id}</span> : null}
                        {call.prompt_hash ? <span>prompt {call.prompt_hash}</span> : null}
                        <Link className="text-primary hover:underline" href={`/admin/posts/${call.raw_post_id}`}>
                            เปิดโพสต์
                        </Link>
                        {showRun ? (
                            <Link className="text-primary hover:underline" href={`/admin/runs/${call.step}/${call.run_id}`}>
                                เปิดรัน
                            </Link>
                        ) : null}
                    </div>
                    {call.error ? (
                        <p className="rounded-md bg-red-50 p-2 text-xs text-red-700">
                            <LogValue label="Error" value={call.error} />
                        </p>
                    ) : null}
                    {caption ? <JsonView label="Caption" value={caption} /> : null}
                    {call.response_text ? <JsonView label="คำตอบของโมเดล" value={call.response_text} /> : null}
                    {call.parsed ? <JsonView label="ผลหลัง parse" value={call.parsed} /> : null}
                    <JsonView label="Request ที่ส่งไป" value={call.request} />
                    <JsonView label="Raw response" value={call.response_raw} />
                </div>
            ) : null}
        </li>
    );
}
