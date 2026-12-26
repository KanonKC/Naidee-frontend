"use client";

import { CheckIcon, PlusIcon } from "lucide-react";
import { EventSummary } from "@/lib/types";
import { categoryColorVar, primaryCategory } from "@/lib/categories";
import { formatEventDateDisplay } from "@/lib/date-filter";

export function EventRow({
    event,
    added,
    disabled,
    onToggle,
    onOpen,
    note
}: {
    event: EventSummary;
    added: boolean;
    disabled?: boolean;
    onToggle: () => void;
    onOpen?: () => void;
    note?: string | null;
}) {
    const category = primaryCategory(event.categories);
    return (
        <div className="flex items-center gap-3 py-2">
            <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <div className="size-12 shrink-0 overflow-hidden rounded-xl" style={{ background: categoryColorVar(category) }}>
                    {event.thumbnail_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={event.thumbnail_url} alt="" className="size-full object-cover" loading="lazy" />
                    )}
                </div>
                <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold">{event.title ?? "ไม่มีชื่อกิจกรรม"}</div>
                    <div className="truncate text-[12px] text-muted-foreground">{event.venue?.name}</div>
                    <div className="truncate text-[12px] text-muted-foreground">
                        {note ?? formatEventDateDisplay(event.start_at, event.end_at, event.start_time_known, event.end_time_known)}
                    </div>
                </div>
            </button>
            <button
                type="button"
                onClick={onToggle}
                disabled={disabled && !added}
                aria-label={added ? "เอาออกจากทริป" : "เพิ่มในทริป"}
                className="flex size-9 shrink-0 items-center justify-center rounded-full disabled:opacity-40"
                style={{
                    background: added ? "var(--primary)" : "var(--muted)",
                    color: added ? "var(--primary-foreground)" : "var(--foreground)"
                }}
            >
                {added ? <CheckIcon className="size-4" /> : <PlusIcon className="size-4" />}
            </button>
        </div>
    );
}
