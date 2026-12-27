"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/admin/config/confirm-dialog";
import { formatDateTime } from "@/components/admin/format";
import { adminFetch } from "@/lib/admin/api";
import { FOOD_CATEGORIES } from "@/lib/categories";
import { formatPin, parsePin } from "@/lib/admin/venues";
import { foodMergePair, foodPin, foodTitle, mapsSearchUrl, matchesFoodPlace, type AdminFoodPlace, type AdminFoodPlaceDetail, type FoodMergePair } from "@/lib/admin/food";
import { cn } from "@/lib/utils";

// Leaflet touches window on import.
const VenueMap = dynamic(() => import("@/components/admin/venues/venue-map"), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> });

const FIELD =
    "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-red-500";

interface Props {
    places: AdminFoodPlace[];
    onSelect: (id: string) => void;
    onChanged: () => void;
}

export function FoodSheet({ place, onClose, ...rest }: Props & { place: AdminFoodPlace | null; onClose: () => void }) {
    return (
        <Sheet open={place !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
                {place ? <FoodEditor key={place.id} place={place} {...rest} /> : null}
            </SheetContent>
        </Sheet>
    );
}

/** What the form edits, as typed. */
function toForm(place: AdminFoodPlace) {
    return {
        name: place.name,
        name_th: place.name_th ?? "",
        branch: place.branch ?? "",
        address_text: place.address_text ?? "",
        pin: formatPin(foodPin(place)),
        categories: place.categories,
        price_min: place.price_min?.toString() ?? "",
        price_max: place.price_max?.toString() ?? "",
        price_text: place.price_text ?? "",
        is_hidden: place.is_hidden
    };
}

type Form = ReturnType<typeof toForm>;

const isPrice = (text: string) => /^\d{0,6}$/.test(text.trim());
const toPrice = (text: string) => (text.trim() ? Number(text) : null);

/** The PATCH fields that differ from the saved place. Call only with a valid form. */
function changesOf(place: AdminFoodPlace, form: Form): Record<string, unknown> {
    const saved = toForm(place);
    const pin = parsePin(form.pin) ?? null;
    const changes: Record<string, unknown> = {};
    if (form.name.trim() !== saved.name) changes.name = form.name.trim();
    for (const key of ["name_th", "branch", "address_text", "price_text"] as const) {
        if (form[key].trim() !== saved[key]) changes[key] = form[key].trim() || null;
    }
    for (const key of ["price_min", "price_max"] as const) {
        if (toPrice(form[key]) !== place[key]) changes[key] = toPrice(form[key]);
    }
    if (formatPin(pin) !== saved.pin) Object.assign(changes, { lat: pin?.lat ?? null, lng: pin?.lng ?? null });
    if (form.categories.join() !== saved.categories.join()) changes.categories = form.categories;
    if (form.is_hidden !== saved.is_hidden) changes.is_hidden = form.is_hidden;
    return changes;
}

function FoodEditor({ place, places, onSelect, onChanged }: Props & { place: AdminFoodPlace }) {
    const [form, setForm] = useState<Form>(() => toForm(place));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [merging, setMerging] = useState<FoodMergePair | null>(null);

    const set = (change: Partial<Form>) => {
        setMessage(null);
        setForm((current) => ({ ...current, ...change }));
    };

    const pin = parsePin(form.pin);
    const [min, max] = [toPrice(form.price_min), toPrice(form.price_max)];
    const priceError = !isPrice(form.price_min) || !isPrice(form.price_max) ? "ใส่เป็นตัวเลขจำนวนเต็ม" : min !== null && max !== null && min > max ? "ราคาต่ำสุดต้องไม่เกินราคาสูงสุด" : null;
    const valid = form.name.trim() !== "" && pin !== undefined && !priceError;
    const changes = valid ? changesOf(place, form) : {};
    const dirty = Object.keys(changes).length > 0;

    async function save() {
        setBusy(true);
        setMessage(null);
        try {
            const { data } = await adminFetch<{ data: AdminFoodPlaceDetail }>(`food-places/${place.id}`, { method: "PATCH", body: changes });
            setForm(toForm(data));
            setMessage({ ok: true, text: "lat" in changes && data.lat !== null ? "บันทึกแล้ว สถานีใกล้เคียงจะขึ้นหลังจบ Food หรือ Process รอบถัดไป" : "บันทึกแล้ว" });
            onChanged();
        } catch (err) {
            setMessage({ ok: false, text: (err as Error).message });
        } finally {
            setBusy(false);
        }
    }

    async function merge({ target, source }: FoodMergePair) {
        await adminFetch("food-places/merge", { method: "POST", body: { target_id: target.id, source_id: source.id } });
        setMessage({ ok: true, text: `รวม ${foodTitle(source)} แล้ว` });
        if (target.id !== place.id) onSelect(target.id);
        onChanged();
    }

    function toggleCategory(id: string) {
        set({ categories: form.categories.includes(id) ? form.categories.filter((entry) => entry !== id) : [...form.categories, id] });
    }

    return (
        <>
            <SheetHeader className="border-b pr-12">
                <SheetTitle className="truncate">{foodTitle(place)}</SheetTitle>
                <SheetDescription>
                    id {place.id} · {place.post_count} โพสต์
                    {place.edited_at ? ` · แก้ล่าสุด ${formatDateTime(place.edited_at)}` : ""}
                </SheetDescription>
            </SheetHeader>

            <form
                id="food-form"
                className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!busy && valid && dirty) void save();
                }}
            >
                <Posts placeId={place.id} />

                <div className="space-y-1.5">
                    <div className="relative z-0 h-64 overflow-hidden rounded-md border">
                        <VenueMap pin={pin ?? null} radius={null} selfId={place.id} venues={[]} onMove={(next) => set({ pin: formatPin(next) })} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {pin ? "ลากหมุดหรือคลิกบนแผนที่เพื่อย้าย" : "คลิกบนแผนที่เพื่อปักหมุด"}
                        {pin && place.location_precision === "street" ? " หมุดนี้เป็นตำแหน่งโดยประมาณในซอย" : ""}
                    </p>
                </div>

                <Field label="พิกัด (lat, lng)" error={pin === undefined ? "ใช้รูปแบบ 13.7467, 100.5349" : null} hint="วางพิกัดที่คัดลอกจาก Google Maps ได้เลย">
                    <input value={form.pin} onChange={(event) => set({ pin: event.target.value })} aria-invalid={pin === undefined} placeholder="ไม่มีพิกัด" className={`${FIELD} font-mono`} />
                </Field>
                <a href={mapsSearchUrl(place)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                    ค้นหาร้านนี้ใน Google Maps <ExternalLinkIcon className="size-3.5" />
                </a>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="ชื่อ" error={form.name.trim() ? null : "ต้องมีชื่อ"}>
                        <input value={form.name} onChange={(event) => set({ name: event.target.value })} aria-invalid={!form.name.trim()} maxLength={255} className={FIELD} />
                    </Field>
                    <Field label="ชื่อไทย" hint="ถ้าใส่ หน้าเว็บจะแสดงชื่อนี้">
                        <input value={form.name_th} onChange={(event) => set({ name_th: event.target.value })} maxLength={255} className={FIELD} />
                    </Field>
                </div>
                <Field label="สาขา" hint="ชื่อห้าง ตึก หรือซอย">
                    <input value={form.branch} onChange={(event) => set({ branch: event.target.value })} maxLength={255} className={FIELD} />
                </Field>
                <Field label="ที่อยู่">
                    <textarea value={form.address_text} onChange={(event) => set({ address_text: event.target.value })} maxLength={500} rows={2} className={`${FIELD} h-auto py-2`} />
                </Field>

                <fieldset className="space-y-1.5">
                    <legend className="text-sm font-medium">หมวดหมู่</legend>
                    <div className="flex flex-wrap gap-1.5">
                        {FOOD_CATEGORIES.map(({ id, label }) => {
                            const index = form.categories.indexOf(id);
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    aria-pressed={index >= 0}
                                    onClick={() => toggleCategory(id)}
                                    className={cn("h-8 rounded-full border px-3 text-sm", index >= 0 ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground")}
                                >
                                    {label}
                                    {index === 0 ? " (หลัก)" : ""}
                                </button>
                            );
                        })}
                    </div>
                    <p className="text-xs text-muted-foreground">อันที่เลือกก่อนเป็นหมวดหลัก</p>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-[6rem_6rem_minmax(0,1fr)]">
                    <Field label="ราคาต่ำสุด" error={priceError}>
                        <input value={form.price_min} onChange={(event) => set({ price_min: event.target.value })} aria-invalid={priceError !== null} inputMode="numeric" className={FIELD} />
                    </Field>
                    <Field label="ราคาสูงสุด">
                        <input value={form.price_max} onChange={(event) => set({ price_max: event.target.value })} aria-invalid={priceError !== null} inputMode="numeric" className={FIELD} />
                    </Field>
                    <Field label="ข้อความราคา">
                        <input value={form.price_text} onChange={(event) => set({ price_text: event.target.value })} maxLength={255} className={FIELD} />
                    </Field>
                </div>

                <label className="flex items-start gap-3 rounded-md border p-3">
                    <input type="checkbox" checked={form.is_hidden} onChange={(event) => set({ is_hidden: event.target.checked })} className="mt-0.5 size-4 accent-primary" />
                    <span className="space-y-0.5">
                        <span className="block text-sm font-medium">ซ่อนจากแผนที่</span>
                        <span className="block text-xs text-muted-foreground">ใช้กับร้านที่ปิดไปแล้วหรือไม่ใช่ร้านอาหาร โพสต์ใหม่จะไม่ทำให้กลับมาแสดง</span>
                    </span>
                </label>

                <MergeInto place={place} places={places} onPick={(other) => setMerging(foodMergePair(other, place))} />
            </form>

            <div className="flex items-center gap-3 border-t p-4">
                <Button type="submit" form="food-form" size="lg" disabled={busy || !valid || !dirty}>
                    {busy ? "กำลังบันทึก..." : "บันทึก"}
                </Button>
                {message ? (
                    <p role="status" className={`min-w-0 text-sm break-words ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
                        {message.text}
                    </p>
                ) : null}
            </div>

            <MergeDialog pair={merging} onClose={() => setMerging(null)} onConfirm={merge} />
        </>
    );
}

/** What the page wrote, which is where the location usually is. */
function Posts({ placeId }: { placeId: string }) {
    const [posts, setPosts] = useState<AdminFoodPlaceDetail["posts"] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        adminFetch<{ data: AdminFoodPlaceDetail }>(`food-places/${placeId}`)
            .then(({ data }) => !cancelled && setPosts(data.posts))
            .catch((err: Error) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, [placeId]);

    if (error) return <p className="text-sm text-red-700">โหลดโพสต์ไม่ได้: {error}</p>;
    if (!posts) return <Skeleton className="h-28 w-full" />;
    return (
        <ul className="max-h-56 divide-y overflow-y-auto rounded-md border">
            {posts.map((post) => (
                <li key={post.id} className="space-y-1 px-3 py-2 text-xs">
                    <a href={post.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                        โพสต์ {formatDateTime(post.posted_at)} <ExternalLinkIcon className="size-3" />
                    </a>
                    <p className="break-words whitespace-pre-wrap text-muted-foreground">{post.caption ?? "ไม่มีแคปชัน"}</p>
                </li>
            ))}
        </ul>
    );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
    return (
        <label className="block space-y-1.5">
            <span className="block text-sm font-medium">{label}</span>
            {children}
            {error ? <span className="block text-xs text-red-700">{error}</span> : hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
        </label>
    );
}

function MergeInto({ place, places, onPick }: { place: AdminFoodPlace; places: AdminFoodPlace[]; onPick: (other: AdminFoodPlace) => void }) {
    const [query, setQuery] = useState("");
    const matches = query.trim() ? places.filter((other) => other.id !== place.id && matchesFoodPlace(other, query.trim())).slice(0, 6) : [];

    return (
        <section className="space-y-2 border-t pt-5">
            <Field label="รวมร้านนี้เข้ากับร้านอื่น" hint="ใช้เมื่อเป็นร้านเดียวกันสาขาเดียวกัน แต่สะกดต่างกัน">
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    // Enter would submit the edit form.
                    onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                    placeholder="ค้นหาร้านที่ถูกต้อง"
                    className={FIELD}
                />
            </Field>
            {query.trim() && matches.length === 0 ? <p className="text-xs text-muted-foreground">ไม่พบร้าน</p> : null}
            {matches.length > 0 ? (
                <ul className="divide-y rounded-md border">
                    {matches.map((other) => (
                        <li key={other.id}>
                            <button type="button" className="w-full px-3 py-2 text-left hover:bg-muted/40" onClick={() => onPick(other)}>
                                <span className="block truncate text-sm">{foodTitle(other)}</span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {foodPin(other) ? other.address_text ?? "มีพิกัด" : "ไม่มีพิกัด"} · {other.post_count} โพสต์
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}

function MergeDialog({ pair, onClose, onConfirm }: { pair: FoodMergePair | null; onClose: () => void; onConfirm: (pair: FoodMergePair) => Promise<void> }) {
    // Keeps its text while the dialog fades out.
    const [last, setLast] = useState(pair);
    if (pair && pair !== last) setLast(pair);
    if (!last) return null;

    return (
        <ConfirmDialog
            open={pair !== null}
            onOpenChange={(open) => !open && onClose()}
            title="รวมสองร้านนี้?"
            description={
                <>
                    <span className="font-medium text-foreground">{foodTitle(last.source)}</span> จะหายไปจากแผนที่ และ {last.source.post_count} โพสต์จะย้ายไปอยู่ที่{" "}
                    <span className="font-medium text-foreground">{foodTitle(last.target)}</span>
                </>
            }
            confirmLabel="รวม"
            onConfirm={() => onConfirm(last)}
        >
            <p className="text-xs text-muted-foreground">ยังไม่มีปุ่มแยกกลับ รายละเอียดร้านจะใช้ของ {foodTitle(last.target)}</p>
        </ConfirmDialog>
    );
}
