"use client";

import { use, useEffect, useState } from "react";
import { adminFetch, LlmCall } from "@/lib/admin/api";
import { LlmCallRow } from "@/components/admin/llm-calls";
import { JsonView } from "@/components/admin/json-view";
import { formatTime } from "@/components/admin/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PostDetail {
    id: string;
    permalink: string;
    caption: string | null;
    media_type: string;
    posted_at: string;
    is_event: boolean | null;
    processed_at: string | null;
    raw_payload: unknown;
    source: { username: string };
    event: Record<string, unknown> | null;
    llm_calls: LlmCall[];
}

export default function AdminPostPage({ params }: PageProps<"/admin/posts/[id]">) {
    const { id } = use(params);
    const [post, setPost] = useState<PostDetail | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        adminFetch<PostDetail>(`posts/${id}`)
            .then(setPost)
            .catch((err: Error) => setError(err.message));
    }, [id]);

    if (error) return <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>;
    if (!post) return <p className="text-sm text-muted-foreground">กำลังโหลด...</p>;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-xl font-semibold">Post #{post.id}</h1>
                <p className="text-sm text-muted-foreground">
                    @{post.source.username} / {formatTime(post.posted_at)} /{" "}
                    <a href={post.permalink} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        เปิดใน Instagram
                    </a>
                </p>
                <p className="mt-1 text-sm">
                    is_event: <b>{post.is_event === null ? "ยังไม่ filter" : String(post.is_event)}</b> / processed:{" "}
                    <b>{post.processed_at ? formatTime(post.processed_at) : "ยังไม่ process"}</b>
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Caption</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-sm whitespace-pre-wrap">{post.caption ?? "(ไม่มี caption)"}</p>
                </CardContent>
            </Card>

            <section className="space-y-2">
                <h2 className="font-semibold">LLM calls ของโพสต์นี้ ({post.llm_calls.length})</h2>
                <ul className="divide-y rounded-lg border bg-background">
                    {post.llm_calls.map((call) => (
                        <LlmCallRow key={call.id} call={call} showRun />
                    ))}
                </ul>
            </section>

            {post.event ? <JsonView label="Event ที่ได้" value={post.event} /> : null}
            <JsonView label="Instagram raw payload" value={post.raw_payload} />
        </div>
    );
}
