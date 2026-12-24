"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

type CopyState = "idle" | "copied" | "failed";

const LABEL: Record<CopyState, string> = { idle: "คัดลอก", copied: "คัดลอกแล้ว", failed: "คัดลอกไม่สำเร็จ" };

export function CopyButton({ text }: { text: string }) {
    const [state, setState] = useState<CopyState>("idle");
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    async function copy(button: HTMLButtonElement) {
        const ok = await copyText(text, button);
        setState(ok ? "copied" : "failed");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setState("idle"), 1500);
    }

    return (
        <Button type="button" variant="ghost" size="xs" onClick={(event) => void copy(event.currentTarget)}>
            {state === "copied" ? <CheckIcon /> : <CopyIcon />}
            <span aria-live="polite">{LABEL[state]}</span>
        </Button>
    );
}

async function copyText(text: string, button: HTMLButtonElement): Promise<boolean> {
    // navigator.clipboard only exists on https and localhost.
    if (navigator.clipboard) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Permission denied: try the older way below.
        }
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.position = "fixed";
    area.style.opacity = "0";
    // Next to the button, because an open sheet takes focus back from anything outside it.
    button.after(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    button.focus();
    return ok;
}
