"use client";

import { useMemo, useState } from "react";
import { Maximize2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toLogContent } from "@/lib/admin/log-content";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/** The inline panel shows at most this much, so a page of big payloads stays quick. The sheet shows it all. */
const PANEL_CHARS = 20_000;
/** A one-line preview longer than this gets a button to open the whole text. */
const PREVIEW_CHARS = 160;

/** One field in a panel. JSON can be switched between Pretty and Raw; copy always takes the whole text. */
export function JsonView({ value, label }: { value: unknown; label: string }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="min-w-0">
            <ContentPanel value={value} label={label} maxChars={PANEL_CHARS} onExpand={() => setOpen(true)} className="max-h-96" />
            <FullViewSheet value={value} label={label} open={open} onOpenChange={setOpen} />
        </div>
    );
}

/** One field on a single line. Long text and JSON get a button that opens the full view. */
export function LogValue({ value, label, className }: { value: unknown; label: string; className?: string }) {
    const [open, setOpen] = useState(false);
    const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "null");
    const isLong = text.length > PREVIEW_CHARS || text.includes("\n");
    // Cheap check, since this runs for every line of a log. The sheet does the real parse.
    const mayBeJson = /^\s*[[{]/.test(text);

    return (
        <span className={cn("min-w-0 break-all", className)}>
            {text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS)}…` : text}
            {isLong || mayBeJson ? (
                <>
                    {" "}
                    <button type="button" className="font-sans whitespace-nowrap text-primary hover:underline" onClick={() => setOpen(true)}>
                        ดูเต็ม
                    </button>
                    <FullViewSheet value={value} label={label} open={open} onOpenChange={setOpen} />
                </>
            ) : null}
        </span>
    );
}

function FullViewSheet({ value, label, open, onOpenChange }: { value: unknown; label: string; open: boolean; onOpenChange: (open: boolean) => void }) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
                <SheetHeader className="pr-12">
                    <SheetTitle>{label}</SheetTitle>
                </SheetHeader>
                <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
                    <ContentPanel value={value} className="min-h-0 flex-1" />
                </div>
            </SheetContent>
        </Sheet>
    );
}

function ContentPanel({
    value,
    label,
    maxChars = Infinity,
    onExpand,
    className
}: {
    value: unknown;
    label?: string;
    maxChars?: number;
    onExpand?: () => void;
    className?: string;
}) {
    const content = useMemo(() => toLogContent(value), [value]);
    const [mode, setMode] = useState<"pretty" | "raw">("pretty");
    const text = mode === "pretty" && content.pretty !== null ? content.pretty : content.raw;
    const isCut = text.length > maxChars;

    return (
        <>
            <div className="mb-1 flex flex-wrap items-center gap-1">
                {label ? <span className="text-xs font-medium text-muted-foreground">{label}</span> : null}
                <div className="ml-auto flex items-center gap-1">
                    {content.pretty !== null ? (
                        <div role="group" aria-label="รูปแบบการแสดงผล" className="flex">
                            <Button type="button" size="xs" variant={mode === "pretty" ? "secondary" : "ghost"} aria-pressed={mode === "pretty"} onClick={() => setMode("pretty")}>
                                Pretty JSON
                            </Button>
                            <Button type="button" size="xs" variant={mode === "raw" ? "secondary" : "ghost"} aria-pressed={mode === "raw"} onClick={() => setMode("raw")}>
                                Raw
                            </Button>
                        </div>
                    ) : null}
                    <CopyButton text={text} />
                    {onExpand ? (
                        <Button type="button" size="xs" variant="ghost" onClick={onExpand}>
                            <Maximize2Icon /> ดูเต็ม
                        </Button>
                    ) : null}
                </div>
            </div>
            <pre tabIndex={0} className={cn("overflow-auto rounded-md bg-slate-950 p-3 text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-100", className)}>
                {isCut ? text.slice(0, maxChars) : text}
            </pre>
            {isCut ? (
                <p className="mt-1 text-xs text-muted-foreground">
                    แสดง {maxChars.toLocaleString()} จาก {text.length.toLocaleString()} ตัวอักษร กด &quot;ดูเต็ม&quot; เพื่อดูทั้งหมด
                </p>
            ) : null}
        </>
    );
}
