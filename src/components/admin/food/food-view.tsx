"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPinOffIcon, SearchIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { adminFetch } from "@/lib/admin/api";
import { categoryLabel } from "@/lib/categories";
import { foodPin, foodTitle, isOnMap, matchesFoodPlace, needsPin, type AdminFoodPlace } from "@/lib/admin/food";
import { FoodSheet } from "@/components/admin/food/food-sheet";
import { cn } from "@/lib/utils";

const FILTERS: { id: string; label: string; test: (place: AdminFoodPlace) => boolean }[] = [
    { id: "review", label: "รอปักหมุด", test: needsPin },
    { id: "map", label: "อยู่บนแผนที่", test: isOnMap },
    { id: "street", label: "หมุดโดยประมาณ", test: (place) => isOnMap(place) && place.location_precision === "street" },
    { id: "outside", label: "นอกกรุงเทพฯ", test: (place) => place.in_bangkok === false },
    { id: "hidden", label: "ซ่อนอยู่", test: (place) => place.is_hidden },
    { id: "all", label: "ทั้งหมด", test: () => true }
];

export function FoodView() {
    const [places, setPlaces] = useState<AdminFoodPlace[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [filterId, setFilterId] = useState("review");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);
    const reload = useCallback(() => setVersion((current) => current + 1), []);

    useEffect(() => {
        let cancelled = false;
        adminFetch<{ data: AdminFoodPlace[] }>("food-places")
            .then((res) => {
                if (cancelled) return;
                setPlaces(res.data);
                setError(null);
            })
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [version]);

    const filter = FILTERS.find((entry) => entry.id === filterId)!;
    const visible = (places ?? []).filter((place) => filter.test(place) && matchesFoodPlace(place, query.trim()));

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-xl font-semibold">Food places</h1>
                <p className="text-sm text-muted-foreground">ร้านจากโพสต์รีวิวบนแผนที่ของกิน ร้านที่ระบบหาที่ตั้งไม่เจอจะรออยู่ที่นี่จนกว่าจะปักหมุดเอง และรอบถัดไปจะไม่เขียนทับร้านที่แก้แล้ว</p>
            </div>

            {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

            {!places && !error ? (
                <div className="space-y-3">
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-80 w-full" />
                </div>
            ) : null}

            {places ? (
                <>
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="relative min-w-0 flex-1 basis-60">
                            <span className="sr-only">ค้นหาร้าน</span>
                            <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="ค้นหาชื่อร้าน สาขา หรือที่อยู่"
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
                                    {entry.label} <span className="tabular-nums">{places.filter(entry.test).length}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {visible.length === 0 ? (
                        <p className="rounded-lg border bg-background py-8 text-center text-sm text-muted-foreground">
                            {places.length === 0 ? "ยังไม่มีร้าน สั่งรัน Food ได้จากหน้า Dashboard" : query.trim() ? "ไม่พบร้านที่ตรงกับการค้นหา" : "ไม่มีร้านในกลุ่มนี้"}
                        </p>
                    ) : (
                        <ul className="divide-y rounded-lg border bg-background">
                            {visible.map((place) => (
                                <li key={place.id}>
                                    <FoodRow place={place} onOpen={() => setSelectedId(place.id)} />
                                </li>
                            ))}
                        </ul>
                    )}

                    <FoodSheet
                        place={places.find((place) => place.id === selectedId) ?? null}
                        places={places}
                        onClose={() => setSelectedId(null)}
                        onSelect={setSelectedId}
                        onChanged={reload}
                    />
                </>
            ) : null}
        </div>
    );
}

function FoodRow({ place, onOpen }: { place: AdminFoodPlace; onOpen: () => void }) {
    const station = place.nearest_station;
    return (
        <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 px-4 py-3 text-left text-sm hover:bg-muted/40">
            <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{foodTitle(place)}</span>
                <span className="block truncate text-xs text-muted-foreground">
                    {[place.categories.map(categoryLabel).join(", ") || "ไม่มีหมวดหมู่", place.address_text].filter(Boolean).join(" · ")}
                </span>
            </span>
            <span className="shrink-0 text-right text-xs">
                <PinState place={place} />
                <span className="block text-muted-foreground tabular-nums">
                    {station ? `${station.name_th ?? station.name} ${station.walk_min} นาที · ` : ""}
                    {place.post_count} โพสต์
                </span>
            </span>
        </button>
    );
}

function PinState({ place }: { place: AdminFoodPlace }) {
    if (place.is_hidden) return <span className="text-muted-foreground">ซ่อนอยู่</span>;
    if (place.in_bangkok === false) return <span className="text-muted-foreground">นอกกรุงเทพฯ</span>;
    if (foodPin(place)) {
        return <span className="text-muted-foreground">{{ building: "ตรงตึก", street: "โดยประมาณ", manual: "ปักเอง" }[place.location_precision ?? "manual"]}</span>;
    }
    return (
        <span className="inline-flex items-center gap-1 text-amber-800">
            <MapPinOffIcon className="size-3.5" />
            {place.location_status === "no_place" ? "โพสต์ไม่บอกที่ตั้ง" : place.location_status === "pending" ? "รอหาพิกัด" : "หาที่ตั้งไม่เจอ"}
        </span>
    );
}
