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
    useEffect(() => {
        loadRef.current = load;
    });

    const refresh = useCallback(async () => {
        try {
            setData(await loadRef.current());
            setError(null);
        } catch (err) {
            setError((err as Error).message);
        }
    }, []);

    useEffect(() => {
        // From a timer, not the effect body: the first load is just an immediate tick.
        const first = setTimeout(() => void refresh(), 0);
        const onVisible = () => {
            if (!document.hidden) void refresh();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            clearTimeout(first);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [refresh]);

    // Keyed on busy so that a run started by a button switches to the fast pace
    // at once, instead of after the slow timer that was already ticking.
    const delay = data !== null && isBusy(data) ? fastMs : slowMs;
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        let stopped = false;
        const schedule = () => {
            timer = setTimeout(async () => {
                if (!document.hidden) await refresh();
                if (!stopped) schedule();
            }, delay);
        };
        schedule();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [refresh, delay]);

    return { data, error, refresh };
}
