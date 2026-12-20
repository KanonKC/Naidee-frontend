import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
    success: "bg-emerald-100 text-emerald-800",
    completed: "bg-emerald-100 text-emerald-800",
    succeeded: "bg-emerald-100 text-emerald-800",
    applied: "bg-emerald-100 text-emerald-800",
    partial: "bg-amber-100 text-amber-800",
    parse_failed: "bg-amber-100 text-amber-800",
    missing: "bg-amber-100 text-amber-800",
    warn: "bg-amber-100 text-amber-800",
    stale: "bg-amber-100 text-amber-800",
    failed: "bg-red-100 text-red-800",
    errored: "bg-red-100 text-red-800",
    expired: "bg-red-100 text-red-800",
    canceled: "bg-red-100 text-red-800",
    error: "bg-red-100 text-red-800",
    running: "bg-sky-100 text-sky-800",
    submitted: "bg-sky-100 text-sky-800",
    polling: "bg-sky-100 text-sky-800",
    info: "bg-slate-100 text-slate-700",
    admin: "bg-orange-100 text-orange-800",
    env: "bg-slate-100 text-slate-700",
    default: "bg-slate-50 text-slate-500",
    unset: "bg-red-50 text-red-700"
};

export function StatusBadge({ value, className }: { value: string; className?: string }) {
    return (
        <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", TONE[value] ?? "bg-slate-100 text-slate-700", className)}>
            {value}
        </span>
    );
}
