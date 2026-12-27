"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarDaysIcon, ChevronLeftIcon } from "lucide-react";
import { FoodCard } from "@/components/food/food-card";
import { FoodDetailContent } from "@/components/food/food-detail-content";
import { CompactFoodFilterBar, FoodFilterBar, type FoodFilters } from "@/components/food/food-filter-bar";
import { CategoryFilterSheet } from "@/components/naidee/category-filter-sheet";
import { EmptyState } from "@/components/naidee/empty-state";
import { EventCardSkeleton } from "@/components/naidee/event-card";
import { PinSheet, type PinSheetHandle } from "@/components/naidee/pin-sheet";
import { SearchOverlay } from "@/components/naidee/search-overlay";
import { Button } from "@/components/ui/button";
import { listFoodPlaces } from "@/lib/api";
import { categoryLabel, FOOD_CATEGORIES, primaryCategory } from "@/lib/categories";
import { placeGroupId, searchText, sharedPlaceName } from "@/lib/food/places";
import { formatDistance, haversineMeters, type LatLng } from "@/lib/geo";
import { smallPostImage } from "@/lib/post-image";
import { isNearTransit } from "@/lib/transit";
import type { FoodPlace } from "@/lib/types";

const FoodMap = dynamic(() => import("@/components/food/food-map"), { ssr: false });

/** The map of restaurants and dessert shops. Like the event map, without dates. */
export function FoodView() {
    const [places, setPlaces] = useState<FoodPlace[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    const [categories, setCategories] = useState<Set<string>>(new Set());
    const [search, setSearch] = useState("");
    const [nearTransit, setNearTransit] = useState(false);
    const [categorySheetOpen, setCategorySheetOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);

    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [focusPlaceId, setFocusPlaceId] = useState<string | null>(null);
    // The sheet is sliding away: the pin shrinks along with it instead of after it.
    const [sheetClosing, setSheetClosing] = useState(false);
    const [sheetTop, setSheetTop] = useState(100);
    const [detailPlaceId, setDetailPlaceId] = useState<string | null>(null);
    const [userLocation, setUserLocation] = useState<LatLng | null>(null);

    const sheetRef = useRef<PinSheetHandle>(null);

    useEffect(() => {
        let cancelled = false;
        listFoodPlaces()
            .then((result) => {
                if (!cancelled) setPlaces(result);
            })
            .catch((err) => {
                if (!cancelled) setError(err instanceof Error ? err.message : "โหลดข้อมูลไม่สำเร็จ");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [reloadToken]);

    const filteredPlaces = useMemo(() => {
        const query = search.trim().toLowerCase();
        return places
            .filter(
                (place) =>
                    (categories.size === 0 || place.categories.some((c) => categories.has(c))) &&
                    (!nearTransit || isNearTransit(place)) &&
                    (!query || searchText(place).includes(query))
            )
            .sort((a, b) => (b.latest_posted_at ?? "").localeCompare(a.latest_posted_at ?? ""));
    }, [places, categories, nearTransit, search]);

    const selectedPlaces = selectedGroupId ? filteredPlaces.filter((p) => placeGroupId(p) === selectedGroupId) : [];
    const selectedName = sharedPlaceName(selectedPlaces) ?? "จุดที่เลือก";
    const detailPlace = places.find((p) => p.id === detailPlaceId) ?? null;
    const hasActiveFilters = categories.size > 0 || search.trim() !== "" || nearTransit;

    function clearSelection() {
        setSelectedGroupId(null);
        setSheetClosing(false);
    }

    function selectGroup(groupId: string, placeId: string | null) {
        setSelectedGroupId(groupId);
        setSheetClosing(false);
        setFocusPlaceId(placeId);
    }

    function retryLoad() {
        setLoading(true);
        setError(null);
        setReloadToken((n) => n + 1);
    }

    function clearAllFilters() {
        setCategories(new Set());
        setSearch("");
        setNearTransit(false);
        clearSelection();
    }

    const filters: FoodFilters = {
        search,
        onSearchChange: (value) => {
            setSearch(value);
            clearSelection();
        },
        categories,
        onToggleCategory: (id) => {
            setCategories((prev) => {
                const next = new Set(prev);
                if (!next.delete(id)) next.add(id);
                return next;
            });
            clearSelection();
        },
        onSelectAll: () => {
            setCategories(new Set());
            clearSelection();
        },
        nearTransit,
        onToggleNearTransit: () => {
            setNearTransit((v) => !v);
            clearSelection();
        }
    };

    function placeDistance(place: FoodPlace): string | null {
        return userLocation ? formatDistance(haversineMeters(userLocation, place)) : null;
    }

    function renderList(shown: FoodPlace[], onSelect: (place: FoodPlace) => void) {
        if (error) {
            return (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                    <p className="text-sm text-muted-foreground">{error}</p>
                    <Button variant="secondary" className="rounded-full" onClick={retryLoad}>
                        ลองใหม่
                    </Button>
                </div>
            );
        }
        if (loading) {
            return (
                <div className="grid grid-cols-2 gap-4 px-4 pb-5">
                    {[0, 1, 2, 3].map((i) => (
                        <EventCardSkeleton key={i} />
                    ))}
                </div>
            );
        }
        if (shown.length === 0) {
            return (
                <div className="flex flex-1 items-center justify-center">
                    {hasActiveFilters ? (
                        <EmptyState
                            title="ยังไม่เจอร้านที่ตรงใจ"
                            message="ลองเปลี่ยนหมวดหมู่หรือคำค้นดูนะ"
                            actionLabel="ล้างตัวกรอง"
                            onAction={clearAllFilters}
                        />
                    ) : (
                        <EmptyState title="ยังไม่มีร้านบนแผนที่" message="แวะมาดูใหม่เร็ว ๆ นี้นะ" />
                    )}
                </div>
            );
        }
        return (
            <div className="grid flex-1 auto-rows-min grid-cols-2 gap-4 overflow-y-auto px-4 pb-5">
                {shown.map((place) => (
                    <FoodCard
                        key={place.id}
                        place={place}
                        distance={placeDistance(place)}
                        onClick={() => onSelect(place)}
                    />
                ))}
            </div>
        );
    }

    const countText = (
        <>
            เจอ <b className="font-bold text-foreground tabular-nums">{filteredPlaces.length}</b> ร้าน
        </>
    );

    return (
        <main className="relative h-dvh w-full overflow-hidden bg-background">
            <div className="absolute inset-0 z-0">
                <FoodMap
                    places={filteredPlaces}
                    selectedGroupId={sheetClosing ? null : selectedGroupId}
                    selectedItemId={focusPlaceId}
                    onSelectGroup={(groupId) => selectGroup(groupId, null)}
                    onMapClick={() => sheetRef.current?.requestClose()}
                    userLocation={userLocation}
                    onLocated={setUserLocation}
                    autoLocate
                    locateBottomOffset={sheetTop < 100 ? `calc(${100 - sheetTop}% + 14px)` : "1rem"}
                />
            </div>

            <div
                className="pointer-events-none absolute top-4 left-4 z-20 hidden text-[26px] font-bold lg:block"
                style={{ color: "var(--primary)", textShadow: "0 1px 0 #fff" }}
            >
                ไหนดี ของกิน
            </div>

            {sheetTop >= 100 && !searchOpen && (
                <Link
                    href="/"
                    className="absolute bottom-4 left-3 z-30 flex h-12 items-center gap-2 rounded-full bg-card px-4 text-[15px] font-semibold"
                    style={{ color: "var(--primary)", boxShadow: "var(--shadow-float)" }}
                >
                    <CalendarDaysIcon className="size-5" /> แผนที่อีเวนต์
                </Link>
            )}

            <div className="absolute top-3 right-3 left-3 z-30 lg:hidden">
                <CompactFoodFilterBar
                    {...filters}
                    onSearchOpen={() => setSearchOpen(true)}
                    onCategoryOpen={() => setCategorySheetOpen(true)}
                />
                {!loading && filteredPlaces.length === 0 && (
                    <MapNotice
                        text={error ?? (hasActiveFilters ? "ยังไม่เจอร้านที่ตรงกับตัวกรอง" : "ยังไม่มีร้านบนแผนที่ แวะมาดูใหม่เร็ว ๆ นี้นะ")}
                        actionLabel={error ? "ลองใหม่" : hasActiveFilters ? "ล้างตัวกรอง" : undefined}
                        onAction={error ? retryLoad : clearAllFilters}
                    />
                )}
            </div>

            {!searchOpen && selectedGroupId && selectedPlaces.length > 0 && (
                <PinSheet
                    ref={sheetRef}
                    groupId={selectedGroupId}
                    label={selectedPlaces.length > 1 ? selectedName : selectedPlaces[0].name}
                    items={selectedPlaces.map((place) => ({
                        id: place.id,
                        title: place.name,
                        subtitle: categoryLabel(primaryCategory(place.categories)),
                        placeName: `${place.branch ?? selectedName} • ${selectedPlaces.length} ร้าน`,
                        imageUrl: smallPostImage(place.thumbnail_url, 96)
                    }))}
                    initialItemId={focusPlaceId}
                    onItemChange={setFocusPlaceId}
                    onCloseStart={() => setSheetClosing(true)}
                    onClose={clearSelection}
                    onTopChange={setSheetTop}
                    renderDetail={(placeId, controls) => {
                        const place = selectedPlaces.find((p) => p.id === placeId);
                        return place && <FoodDetailContent place={place} distance={placeDistance(place)} {...controls} />;
                    }}
                />
            )}

            <div
                className="absolute inset-y-0 right-0 z-30 hidden w-[400px] flex-col bg-background lg:flex"
                style={{ boxShadow: "-8px 0 24px rgba(154,52,18,.08)" }}
            >
                <div className="flex flex-col gap-2.5 p-4 pb-1.5">
                    <FoodFilterBar {...filters} wrapCategories />
                </div>
                {selectedPlaces.length > 0 ? (
                    <>
                        <CountLine actionLabel="ดูทั้งหมด" onAction={() => sheetRef.current?.requestClose()}>
                            <b className="font-bold text-foreground">{selectedName}</b> {selectedPlaces.length} ร้าน
                        </CountLine>
                        {renderList(selectedPlaces, (place) => {
                            setFocusPlaceId(place.id);
                            setDetailPlaceId(place.id);
                        })}
                    </>
                ) : (
                    <>
                        <CountLine>{countText}</CountLine>
                        {renderList(filteredPlaces, (place) => setDetailPlaceId(place.id))}
                    </>
                )}
            </div>

            <SearchOverlay open={searchOpen}>
                <div className="px-4 pt-3 pb-1.5">
                    <FoodFilterBar
                        {...filters}
                        trailingAction={
                            <button
                                type="button"
                                onClick={() => setSearchOpen(false)}
                                aria-label="ย้อนกลับ"
                                className="flex size-11 shrink-0 items-center justify-center rounded-full"
                                style={{ background: "var(--muted)" }}
                            >
                                <ChevronLeftIcon className="size-5" />
                            </button>
                        }
                    />
                </div>
                <CountLine actionLabel={hasActiveFilters ? "ล้างตัวกรอง" : undefined} onAction={clearAllFilters}>
                    {countText}
                </CountLine>
                {renderList(filteredPlaces, (place) => {
                    setSearchOpen(false);
                    selectGroup(placeGroupId(place), place.id);
                })}
            </SearchOverlay>

            <CategoryFilterSheet
                open={categorySheetOpen}
                onOpenChange={setCategorySheetOpen}
                options={FOOD_CATEGORIES}
                categories={categories}
                onToggleCategory={filters.onToggleCategory}
                onSelectAll={filters.onSelectAll}
            />

            {detailPlace && (
                <div className="absolute inset-0 z-[70] overflow-y-auto bg-[rgba(28,25,23,.35)]">
                    <div className="mx-auto min-h-full max-w-[520px] bg-background">
                        <FoodDetailContent
                            place={detailPlace}
                            distance={placeDistance(detailPlace)}
                            topLeftAction={
                                <button
                                    type="button"
                                    onClick={() => setDetailPlaceId(null)}
                                    aria-label="กลับ"
                                    className="flex size-11 items-center justify-center rounded-full bg-white/92 shadow-[var(--shadow-float)]"
                                >
                                    <ChevronLeftIcon className="size-5.5" />
                                </button>
                            }
                        />
                    </div>
                </div>
            )}
        </main>
    );
}

function CountLine({
    children,
    actionLabel,
    onAction
}: {
    children: React.ReactNode;
    actionLabel?: string;
    onAction?: () => void;
}) {
    return (
        <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5">
            <div className="truncate text-[13px] text-muted-foreground">{children}</div>
            {actionLabel && (
                <button
                    type="button"
                    onClick={onAction}
                    className="shrink-0 text-[13px] font-semibold"
                    style={{ color: "var(--primary)" }}
                >
                    {actionLabel}
                </button>
            )}
        </div>
    );
}

/** Says why the map has no pins, on mobile where the list is not on screen. */
function MapNotice({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction: () => void }) {
    return (
        <div
            role="status"
            className="mt-2 flex items-center justify-between gap-3 rounded-[20px] bg-card px-4 py-3 text-[14px] shadow-[var(--shadow-float)]"
        >
            <span>{text}</span>
            {actionLabel && (
                <button
                    type="button"
                    onClick={onAction}
                    className="shrink-0 font-semibold"
                    style={{ color: "var(--primary)" }}
                >
                    {actionLabel}
                </button>
            )}
        </div>
    );
}
