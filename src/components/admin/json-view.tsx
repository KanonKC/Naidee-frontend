"use client";

import { useState } from "react";
import { CopyIcon, CheckIcon } from "lucide-react";

/** Pretty JSON with a copy button. Strings that hold JSON are expanded too. */
export function JsonView({ value, label }: { value: unknown; label?: string }) {
    const [copied, setCopied] = useState(false);
    let shown = value;
    if (typeof value === "string") {
        try {
            shown = JSON.parse(value);
        } catch {
            shown = value;
        }
    }
    const text = typeof shown === "string" ? shown : JSON.stringify(shown, null, 2);

    return (
        <div className="min-w-0">
            <div className="mb-1 flex items-center justify-between gap-2">
                {label ? <span className="text-xs font-medium text-muted-foreground">{label}</span> : <span />}
                <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => {
                        void navigator.clipboard.writeText(text ?? "");
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                    }}
                >
                    {copied ? <CheckIcon className="size-3" /> : <CopyIcon className="size-3" />}
                    {copied ? "copied" : "copy"}
                </button>
            </div>
            <pre className="max-h-96 overflow-auto rounded-md bg-slate-950 p-3 text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-100">
                {text ?? "null"}
            </pre>
        </div>
    );
}
