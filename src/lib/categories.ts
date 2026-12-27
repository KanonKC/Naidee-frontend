export interface CategoryDef {
    id: string;
    label: string;
}

export const CATEGORIES: CategoryDef[] = [
    { id: "music", label: "Music" },
    { id: "art", label: "Art" },
    { id: "workshop", label: "Workshop" },
    { id: "market", label: "Market" },
    { id: "film", label: "Film" },
    { id: "talk", label: "Talk" }
];

/** For /food. The ids are core-api's values; each also has a --cat-<id> colour in globals.css. */
export const FOOD_CATEGORIES: CategoryDef[] = [
    { id: "bakery", label: "เบเกอรี่" },
    { id: "ice_cream", label: "ไอศกรีม" },
    { id: "dessert", label: "ของหวาน" },
    { id: "drinks", label: "ชา/กาแฟ" },
    { id: "cafe", label: "คาเฟ่" },
    { id: "thai", label: "ไทย" },
    { id: "japanese", label: "ญี่ปุ่น" },
    { id: "korean", label: "เกาหลี" },
    { id: "chinese", label: "จีน" },
    { id: "western", label: "ฝรั่ง" }
];

const ALL_CATEGORIES = [...CATEGORIES, ...FOOD_CATEGORIES];
const KNOWN_IDS = new Set(ALL_CATEGORIES.map((c) => c.id));

export function categoryColorVar(category: string | null): string {
    if (category && KNOWN_IDS.has(category)) return `var(--cat-${category})`;
    return "var(--naidee-stone-500)";
}

export function categorySoftVar(category: string | null): string {
    if (category && KNOWN_IDS.has(category)) return `var(--cat-${category}-soft)`;
    return "var(--muted)";
}

export function primaryCategory(categories: string[]): string | null {
    return categories[0] ?? null;
}

export function categoryLabel(category: string | null): string {
    const known = ALL_CATEGORIES.find((c) => c.id === category);
    if (known) return known.label;
    if (!category) return "อื่นๆ";
    return category.charAt(0).toUpperCase() + category.slice(1);
}
