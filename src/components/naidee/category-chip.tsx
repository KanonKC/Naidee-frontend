"use client";

import { categoryColorVar, categoryLabel, type CategoryDef } from "@/lib/categories";

interface CategoryChipProps {
    category: string;
    selected: boolean;
    onClick: () => void;
}

export function CategoryChip({ category, selected, onClick }: CategoryChipProps) {
    const color = categoryColorVar(category);
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full px-3.5 font-sans text-[13px] font-semibold transition-colors duration-150 ease-out"
            style={{
                minHeight: 34,
                border: selected ? "1.5px solid transparent" : "1.5px solid var(--border)",
                background: selected ? color : "var(--card)",
                color: selected ? "#fff" : "var(--naidee-stone-700)"
            }}
        >
            <span
                className="size-2 rounded-full"
                style={{ background: selected ? "#fff" : color }}
            />
            {categoryLabel(category)}
        </button>
    );
}

interface CategoryChipsProps {
    options: CategoryDef[];
    selected: Set<string>;
    onToggle: (id: string) => void;
    onSelectAll: () => void;
}

/** "ทั้งหมด" and a chip for each category. The parent lays them out. */
export function CategoryChips({ options, selected, onToggle, onSelectAll }: CategoryChipsProps) {
    const allSelected = selected.size === 0;
    return (
        <>
            <button
                type="button"
                onClick={onSelectAll}
                aria-pressed={allSelected}
                className="inline-flex flex-shrink-0 items-center rounded-full px-3.5 font-sans text-[13px] font-semibold transition-colors duration-150 ease-out"
                style={{
                    minHeight: 34,
                    border: allSelected ? "1.5px solid transparent" : "1.5px solid var(--border)",
                    background: allSelected ? "var(--primary)" : "var(--card)",
                    color: allSelected ? "var(--primary-foreground)" : "var(--naidee-stone-700)"
                }}
            >
                ทั้งหมด
            </button>
            {options.map((c) => (
                <CategoryChip key={c.id} category={c.id} selected={selected.has(c.id)} onClick={() => onToggle(c.id)} />
            ))}
        </>
    );
}
