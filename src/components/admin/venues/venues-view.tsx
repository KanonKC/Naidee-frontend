"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPinOffIcon, SearchIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFetch } from "@/lib/admin/api";
import { matchesVenue, outsideBangkok, pinOf, type AdminVenue, type VenueList } from "@/lib/admin/venues";
import { VenueSheet } from "@/components/admin/venues/venue-sheet";
import { cn } from "@/lib/utils";

const FILTERS: { id: string; label: string; test: (venue: AdminVenue) => boolean }[] = [
    { id: "all", label: "ทั้งหมด", test: () => true },
    { id: "radius", label: "ตั้งรัศมีเอง", test: (venue) => venue.radius_m !== null },
    { id: "no-pin", label: "ไม่มีพิกัด", test: (venue) => pinOf(venue) === null },
    { id: "outside", label: "นอกกรุงเทพฯ", test: outsideBangkok }
];

export function VenuesView({ icons }: { icons: string[] }) {
    const [list, setList] = useState<VenueList | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [filterId, setFilterId] = useState("all");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);
    const reload = useCallback(() => setVersion((current) => current + 1), []);

    useEffect(() => {
        let cancelled = false;
        adminFetch<VenueList>("venues")
            .then((res) => {
                if (cancelled) return;
                setList(res);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [version]);

    const venues = list?.data ?? [];
    const filter = FILTERS.find((entry) => entry.id === filterId)!;
    const visible = venues.filter((venue) => filter.test(venue) && matchesVenue(venue, query.trim()));
    const selected = venues.find((venue) => venue.id === selectedId) ?? null;

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-xl font-semibold">Venues</h1>
                <p className="text-sm text-muted-foreground">
                    โพสต์ใหม่ที่พิกัดตกอยู่ในรัศมีของสถานที่ไหน จะนับเป็นสถานที่นั้นโดยไม่สร้างหมุดใหม่
                    {list ? ` สถานที่ที่ไม่ได้ตั้งรัศมีเองใช้ค่าเริ่มต้น ${list.default_radius_m} ม.` : ""}
                </p>
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

            {!list && !error ? (
                <div className="space-y-3">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-80 w-full" />
                </div>
            ) : null}

            {list ? (
                <>
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="relative min-w-0 flex-1 basis-60">
                            <span className="sr-only">ค้นหาสถานที่</span>
                            <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="ค้นหาชื่อ ชื่อเรียกอื่น หรือที่อยู่"
                                className="h-9 w-full rounded-md border bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                            />
                        </label>
                        <div className="flex flex-wrap gap-1" role="group" aria-label="ตัวกรอง">
                            {FILTERS.map((entry) => (
                                <button
                                    key={entry.id}
                                    type="button"
                                    aria-pressed={entry.id === filterId}
                                    onClick={() => setFilterId(entry.id)}
                                    className={cn(
                                        "h-8 rounded-full border px-3 text-sm whitespace-nowrap",
                                        entry.id === filterId ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {entry.label} <span className="tabular-nums">{venues.filter(entry.test).length}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {visible.length === 0 ? (
                        <p className="rounded-lg border bg-background py-8 text-center text-sm text-muted-foreground">ไม่พบสถานที่ที่ตรงกับการค้นหา</p>
                    ) : (
                        <ul className="divide-y rounded-lg border bg-background">
                            {visible.map((venue) => (
                                <li key={venue.id}>
                                    <VenueRow venue={venue} defaultRadius={list.default_radius_m} onOpen={() => setSelectedId(venue.id)} />
                                </li>
                            ))}
                        </ul>
                    )}

                    <VenueSheet
                        venue={selected}
                        venues={venues}
                        defaultRadius={list.default_radius_m}
                        icons={icons}
                        onClose={() => setSelectedId(null)}
                        onSelect={setSelectedId}
                        onChanged={reload}
                    />
                </>
            ) : null}
        </div>
    );
}

function VenueRow({ venue, defaultRadius, onOpen }: { venue: AdminVenue; defaultRadius: number; onOpen: () => void }) {
    return (
        <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 px-4 py-3 text-left text-sm hover:bg-muted/40">
            <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{venue.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                    {[venue.name_th, venue.aliases.length > 0 ? `ชื่อเรียกอื่น ${venue.aliases.length} ชื่อ` : null].filter(Boolean).join(" · ") || "ไม่มีชื่อไทย"}
                </span>
            </span>
            <span className="shrink-0 text-right text-xs">
                {pinOf(venue) ? (
                    <span className={venue.radius_m === null ? "text-muted-foreground" : "font-medium"}>รัศมี {venue.radius_m ?? defaultRadius} ม.</span>
                ) : (
                    <span className="inline-flex items-center gap-1 text-amber-800">
                        <MapPinOffIcon className="size-3.5" /> ไม่มีพิกัด
                    </span>
                )}
                <span className="block text-muted-foreground tabular-nums">{venue.event_count} event</span>
            </span>
        </button>
    );
}
