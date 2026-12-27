"use client";

import { SearchIcon } from "lucide-react";
import { CategoryChips } from "@/components/naidee/category-chip";
import { CategoryTriggerChip, NearTransitChip } from "@/components/naidee/compact-filters";
import { FOOD_CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";

const SEARCH_PLACEHOLDER = "หาร้าน ห้าง หรือสถานี";

export interface FoodFilters {
    search: string;
    onSearchChange: (value: string) => void;
    categories: Set<string>;
    onToggleCategory: (id: string) => void;
    onSelectAll: () => void;
    nearTransit: boolean;
    onToggleNearTransit: () => void;
}

/** Over the map on mobile. Search and categories open their own screens. */
export function CompactFoodFilterBar({
    search,
    categories,
    nearTransit,
    onToggleNearTransit,
    onSearchOpen,
    onCategoryOpen
}: FoodFilters & { onSearchOpen: () => void; onCategoryOpen: () => void }) {
    return (
        <div className="flex flex-col gap-2">
            <button
                type="button"
                onClick={onSearchOpen}
                className="flex items-center gap-2.5 rounded-full bg-card px-4 text-left shadow-[var(--shadow-float)]"
                style={{ minHeight: 40 }}
            >
                <SearchIcon className="size-4.5 shrink-0 text-muted-foreground" />
                <span className="truncate text-[14px] text-muted-foreground">{search || SEARCH_PLACEHOLDER}</span>
            </button>
            <div className="no-scrollbar flex gap-2 overflow-x-auto p-0.5">
                <CategoryTriggerChip count={categories.size} onClick={onCategoryOpen} />
                <NearTransitChip active={nearTransit} onClick={onToggleNearTransit} />
            </div>
        </div>
    );
}

/** Every filter at once, for the desktop sidebar and the mobile search screen. */
export function FoodFilterBar({
    search,
    onSearchChange,
    categories,
    onToggleCategory,
    onSelectAll,
    nearTransit,
    onToggleNearTransit,
    wrapCategories,
    trailingAction
}: FoodFilters & { wrapCategories?: boolean; trailingAction?: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
                <div
                    className="flex flex-1 items-center gap-2.5 rounded-full border border-border bg-card px-4 shadow-[var(--shadow-card)]"
                    style={{ minHeight: 44 }}
                >
                    <SearchIcon className="size-4.5 shrink-0 text-muted-foreground" />
                    <input
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder={SEARCH_PLACEHOLDER}
                        aria-label={SEARCH_PLACEHOLDER}
                        className="h-full w-full bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                </div>
                {trailingAction}
            </div>
            <div className="flex p-0.5">
                <NearTransitChip active={nearTransit} onClick={onToggleNearTransit} />
            </div>
            <div className={cn("no-scrollbar flex gap-2 p-0.5", wrapCategories ? "flex-wrap" : "overflow-x-auto")}>
                <CategoryChips
                    options={FOOD_CATEGORIES}
                    selected={categories}
                    onToggle={onToggleCategory}
                    onSelectAll={onSelectAll}
                />
            </div>
        </div>
    );
}
