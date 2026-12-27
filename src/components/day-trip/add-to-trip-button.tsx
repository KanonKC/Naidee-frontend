"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckIcon, RouteIcon } from "lucide-react";
import { MAX_STOPS, tripStorage, useDayTripEnabled } from "@/lib/day-trip";
import { Button } from "@/components/ui/button";

/** On an event's detail: put it in the Day Trip being planned in this browser. */
export function AddToTripButton({ eventId }: { eventId: string }) {
    const pathname = usePathname();
    const enabled = useDayTripEnabled();
    const [state, setState] = useState<"idle" | "added" | "full">("idle");

    useEffect(() => {
        // localStorage is only readable after mount.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState(tripStorage.hasStop(eventId) ? "added" : "idle");
    }, [eventId]);

    // The planner has its own add buttons.
    if (pathname?.startsWith("/trip") || !enabled) return null;

    if (state === "added") {
        return (
            <Link
                href="/trip"
                className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full border text-base font-semibold"
                style={{ borderColor: "var(--primary)", color: "var(--primary)" }}
            >
                <CheckIcon className="size-5" /> อยู่ในทริปแล้ว ไปจัดทริป
            </Link>
        );
    }
    return (
        <Button
            variant="secondary"
            className="mt-2 h-12 w-full gap-2 rounded-full text-base font-semibold"
            onClick={() => setState(tripStorage.addStop(eventId) === "full" ? "full" : "added")}
        >
            <RouteIcon className="size-5" />
            {state === "full" ? `ทริปเต็มแล้ว (${MAX_STOPS} จุด)` : "เพิ่มในทริป 1 วัน"}
        </Button>
    );
}
