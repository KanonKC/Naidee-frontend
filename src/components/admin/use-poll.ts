"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads data and keeps it fresh: every `fastMs` while `isBusy(data)` says
 * something is still running, otherwise every `slowMs`. Pauses while the tab
 * is hidden.
 */
export function usePoll<T>(load: () => Promise<T>, isBusy: (data: T) => boolean, fastMs = 5000, slowMs = 30000) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const loadRef = useRef(load);
    const busyRef = useRef(isBusy);
    useEffect(() => {
        loadRef.current = load;
        busyRef.current = isBusy;
    });

    const refresh = useCallback(async () => {
        try {
            const next = await loadRef.current();
            setData(next);
            setError(null);
            return next;
        } catch (err) {
            setError((err as Error).message);
            return null;
        }
    }, []);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        let stopped = false;

        const tick = async () => {
            const next = document.hidden ? null : await refresh();
            if (stopped) return;
            const delay = next && busyRef.current(next) ? fastMs : slowMs;
            timer = setTimeout(tick, delay);
        };
        void tick();

        const onVisible = () => {
            if (!document.hidden) void refresh();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            stopped = true;
            if (timer) clearTimeout(timer);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [refresh, fastMs, slowMs]);

    return { data, error, refresh };
}
