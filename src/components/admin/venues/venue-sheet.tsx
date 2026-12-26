"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/admin/config/confirm-dialog";
import { AdminApiError, adminFetch } from "@/lib/admin/api";
import { formatPin, matchesVenue, MAX_RADIUS_M, mergePair, nameTakenBy, parsePin, pinOf, venuesWithin, type AdminVenue, type MergePair } from "@/lib/admin/venues";

// Leaflet touches window on import.
const VenueMap = dynamic(() => import("@/components/admin/venues/venue-map"), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> });

const FIELD =
    "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-red-500";

interface Props {
    venues: AdminVenue[];
    defaultRadius: number;
    icons: string[];
    onSelect: (id: string) => void;
    onChanged: () => void;
}

export function VenueSheet({ venue, onClose, ...rest }: Props & { venue: AdminVenue | null; onClose: () => void }) {
    return (
        <Sheet open={venue !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
                {venue ? <VenueEditor key={venue.id} venue={venue} {...rest} /> : null}
            </SheetContent>
        </Sheet>
    );
}

/** What the form edits, as typed. */
function toForm(venue: AdminVenue) {
    return {
        name: venue.name,
        name_th: venue.name_th ?? "",
        address_text: venue.address_text ?? "",
        pin: formatPin(pinOf(venue)),
        marker_icon: venue.marker_icon ?? "",
        radius_m: venue.radius_m?.toString() ?? ""
    };
}

type Form = ReturnType<typeof toForm>;

/** The PATCH fields that differ from the saved venue. Call only with a valid form. */
function changesOf(venue: AdminVenue, form: Form): Record<string, unknown> {
    const saved = toForm(venue);
    const pin = parsePin(form.pin) ?? null;
    return {
        ...(form.name.trim() !== saved.name ? { name: form.name.trim() } : {}),
        ...(form.name_th.trim() !== saved.name_th ? { name_th: form.name_th.trim() || null } : {}),
        ...(form.address_text.trim() !== saved.address_text ? { address_text: form.address_text.trim() || null } : {}),
        ...(formatPin(pin) !== saved.pin ? { lat: pin?.lat ?? null, lng: pin?.lng ?? null } : {}),
        ...(form.marker_icon !== saved.marker_icon ? { marker_icon: form.marker_icon || null } : {}),
        ...(form.radius_m.trim() !== saved.radius_m ? { radius_m: form.radius_m.trim() ? Number(form.radius_m) : null } : {})
    };
}

function VenueEditor({ venue, venues, defaultRadius, icons, onSelect, onChanged }: Props & { venue: AdminVenue }) {
    const [form, setForm] = useState<Form>(() => toForm(venue));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [merging, setMerging] = useState<MergePair | null>(null);

    const set = (field: keyof Form) => (value: string) => {
        setMessage(null);
        setForm((current) => ({ ...current, [field]: value }));
    };

    const pin = parsePin(form.pin);
    const radiusText = form.radius_m.trim();
    const radiusValid = !radiusText || (/^\d+$/.test(radiusText) && Number(radiusText) >= 1 && Number(radiusText) <= MAX_RADIUS_M);
    const radius = radiusText && radiusValid ? Number(radiusText) : defaultRadius;
    const valid = form.name.trim() !== "" && pin !== undefined && radiusValid;
    const changes = valid ? changesOf(venue, form) : {};
    const dirty = Object.keys(changes).length > 0;
    const inside = pin ? venuesWithin(venues, venue.id, pin, radius) : [];
    // An icon already in use may live outside this site's own folder.
    const iconOptions = [...new Set([...icons, ...venues.flatMap((entry) => entry.marker_icon ?? [])])].sort();

    async function save() {
        setBusy(true);
        setMessage(null);
        try {
            await adminFetch("venues", { method: "PATCH", body: { data: [{ id: venue.id, ...changes }] } });
            setMessage({ ok: true, text: "บันทึกแล้ว" });
            onChanged();
        } catch (err) {
            const takenBy = err instanceof AdminApiError ? nameTakenBy(err.body) : null;
            const other = venues.find((entry) => entry.id === takenBy);
            if (other) {
                setMessage({ ok: false, text: `ยังไม่ได้บันทึก เพราะชื่อนี้เป็นของ ${other.name} อยู่แล้ว` });
                setMerging(mergePair(other, venue));
            } else {
                setMessage({ ok: false, text: (err as Error).message });
            }
        } finally {
            setBusy(false);
        }
    }

    async function removeAlias(id: string) {
        setMessage(null);
        try {
            await adminFetch(`venues/${venue.id}/aliases/${id}`, { method: "DELETE" });
            onChanged();
        } catch (err) {
            setMessage({ ok: false, text: (err as Error).message });
        }
    }

    async function merge({ target, source }: MergePair) {
        await adminFetch("venues/merge", { method: "POST", body: { target_id: target.id, source_ids: [source.id] } });
        setMessage({ ok: true, text: `รวม ${source.name} แล้ว` });
        if (target.id !== venue.id) onSelect(target.id);
        onChanged();
    }

    return (
        <>
            <SheetHeader className="border-b pr-12">
                <SheetTitle className="truncate">{venue.name}</SheetTitle>
                <SheetDescription>
                    id {venue.id} · {venue.event_count} event
                </SheetDescription>
            </SheetHeader>

            <form
                id="venue-form"
                className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!busy && valid && dirty) void save();
                }}
            >
                <div className="space-y-1.5">
                    <div className="relative z-0 h-64 overflow-hidden rounded-md border">
                        <VenueMap pin={pin ?? null} radius={radius} selfId={venue.id} venues={venues} onMove={(next) => set("pin")(formatPin(next))} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {pin ? "ลากหมุดหรือคลิกบนแผนที่เพื่อย้าย" : "คลิกบนแผนที่เพื่อปักหมุด"} วงกลมคือรัศมี จุดสีส้มคือสถานที่อื่นที่อยู่ในวง
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
                    <Field label="พิกัด (lat, lng)" error={pin === undefined ? "ใช้รูปแบบ 13.7467, 100.5349" : null} hint="วางพิกัดที่คัดลอกจาก Google Maps ได้เลย">
                        <input value={form.pin} onChange={(event) => set("pin")(event.target.value)} aria-invalid={pin === undefined} placeholder="ไม่มีพิกัด" className={`${FIELD} font-mono`} />
                    </Field>
                    <Field label="รัศมี (เมตร)" error={radiusValid ? null : `ใส่ 1 ถึง ${MAX_RADIUS_M}`} hint={`ว่างไว้ = ${defaultRadius} ม.`}>
                        <input
                            value={form.radius_m}
                            onChange={(event) => set("radius_m")(event.target.value)}
                            aria-invalid={!radiusValid}
                            inputMode="numeric"
                            placeholder={String(defaultRadius)}
                            className={FIELD}
                        />
                    </Field>
                </div>

                {pin ? (
                    <section className="space-y-2">
                        <h3 className="text-sm font-medium">สถานที่อื่นในรัศมี {radius} ม. ({inside.length})</h3>
                        {inside.length > 0 ? (
                            <>
                                <ul className="divide-y rounded-md border">
                                    {inside.map(({ venue: other, distance }) => (
                                        <li key={other.id} className="flex items-center gap-3 px-3 py-2">
                                            <button type="button" className="min-w-0 flex-1 text-left hover:underline" onClick={() => onSelect(other.id)}>
                                                <span className="block truncate">{other.name}</span>
                                                <span className="block text-xs text-muted-foreground">
                                                    ห่าง {Math.round(distance)} ม. · {other.event_count} event{other.radius_m !== null ? ` · มีรัศมีของตัวเอง ${other.radius_m} ม.` : ""}
                                                </span>
                                            </button>
                                            <Button type="button" size="sm" variant="outline" disabled={!pinOf(venue)} onClick={() => setMerging({ target: venue, source: other })}>
                                                รวมเข้าที่นี่
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                                <p className="text-xs text-muted-foreground">
                                    การบันทึกรัศมีไม่รวมสถานที่เหล่านี้ให้ ต้องกดรวมเอง
                                    {pinOf(venue) ? "" : " และต้องบันทึกพิกัดของที่นี่ก่อนจึงจะรวมได้"}
                                </p>
                            </>
                        ) : (
                            <p className="text-xs text-muted-foreground">ไม่มี</p>
                        )}
                    </section>
                ) : null}

                <Field label="ชื่อ" error={form.name.trim() ? null : "ต้องมีชื่อ"} hint="ชื่อเดิมจะถูกเก็บเป็นชื่อเรียกอื่นให้เอง">
                    <input value={form.name} onChange={(event) => set("name")(event.target.value)} aria-invalid={!form.name.trim()} maxLength={255} className={FIELD} />
                </Field>
                <Field label="ชื่อไทย" hint="ชื่อที่แสดงบนหน้าเว็บ ถ้าว่างจะใช้ชื่อด้านบน">
                    <input value={form.name_th} onChange={(event) => set("name_th")(event.target.value)} maxLength={255} className={FIELD} />
                </Field>
                <Field label="ที่อยู่">
                    <textarea value={form.address_text} onChange={(event) => set("address_text")(event.target.value)} maxLength={500} rows={3} className={`${FIELD} h-auto py-2`} />
                </Field>
                <Field label="ไอคอนบนแผนที่">
                    <select value={form.marker_icon} onChange={(event) => set("marker_icon")(event.target.value)} className={FIELD}>
                        <option value="">หมุดปกติ</option>
                        {iconOptions.map((icon) => (
                            <option key={icon} value={icon}>
                                {icon}
                            </option>
                        ))}
                    </select>
                </Field>

                <section className="space-y-2">
                    <h3 className="text-sm font-medium">ชื่อเรียกอื่น ({venue.aliases.length})</h3>
                    <p className="text-xs text-muted-foreground">โพสต์ที่ใช้ชื่อเหล่านี้จะนับเป็นสถานที่นี้</p>
                    {venue.aliases.length > 0 ? (
                        <ul className="flex flex-wrap gap-1.5">
                            {venue.aliases.map((alias) => (
                                <li key={alias.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted py-0.5 pr-1 pl-2.5 text-xs">
                                    <span className="truncate" title={alias.detail_text ? `ใส่ "${alias.detail_text}" ในรายละเอียดที่อยู่ของ event` : undefined}>
                                        {alias.name}
                                        {alias.detail_text ? " (อยู่ข้างใน)" : ""}
                                    </span>
                                    <button type="button" aria-label={`ลบชื่อ ${alias.name}`} className="rounded-full p-1 hover:bg-background" onClick={() => void removeAlias(alias.id)}>
                                        <XIcon className="size-3" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </section>

                <MergeInto venue={venue} venues={venues} onPick={(other) => setMerging(mergePair(other, venue))} />
            </form>

            <div className="flex items-center gap-3 border-t p-4">
                <Button type="submit" form="venue-form" size="lg" disabled={busy || !valid || !dirty}>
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

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
    return (
        <label className="block space-y-1.5">
            <span className="block text-sm font-medium">{label}</span>
            {children}
            {error ? <span className="block text-xs text-red-700">{error}</span> : hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
        </label>
    );
}

/** Finds the venue this one duplicates, for duplicates the radius cannot catch, such as one without a pin. */
function MergeInto({ venue, venues, onPick }: { venue: AdminVenue; venues: AdminVenue[]; onPick: (other: AdminVenue) => void }) {
    const [query, setQuery] = useState("");
    const matches = query.trim() ? venues.filter((other) => other.id !== venue.id && matchesVenue(other, query.trim())).slice(0, 6) : [];

    return (
        <section className="space-y-2 border-t pt-5">
            <Field label="รวมที่นี่เข้ากับสถานที่อื่น" hint="ใช้เมื่อเป็นที่เดียวกันแต่ชื่อสะกดต่างกันหรือไม่มีพิกัด">
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    // Enter would submit the edit form.
                    onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                    placeholder="ค้นหาสถานที่ที่ถูกต้อง"
                    className={FIELD}
                />
            </Field>
            {query.trim() && matches.length === 0 ? <p className="text-xs text-muted-foreground">ไม่พบสถานที่</p> : null}
            {matches.length > 0 ? (
                <ul className="divide-y rounded-md border">
                    {matches.map((other) => (
                        <li key={other.id}>
                            <button type="button" className="w-full px-3 py-2 text-left hover:bg-muted/40" onClick={() => onPick(other)}>
                                <span className="block truncate">{other.name}</span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {pinOf(other) ? other.address_text ?? "มีพิกัด" : "ไม่มีพิกัด"} · {other.event_count} event
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </section>
    );
}

function MergeDialog({ pair, onClose, onConfirm }: { pair: MergePair | null; onClose: () => void; onConfirm: (pair: MergePair) => Promise<void> }) {
    // Keeps its text while the dialog fades out.
    const [last, setLast] = useState(pair);
    if (pair && pair !== last) setLast(pair);
    if (!last) return null;
    const { target, source } = last;

    return (
        <ConfirmDialog
            open={pair !== null}
            onOpenChange={(open) => !open && onClose()}
            title="รวมสองสถานที่นี้?"
            description={
                <>
                    <span className="font-medium text-foreground">{source.name}</span> จะหายไปจากแผนที่ และ {source.event_count} event จะย้ายไปอยู่ที่{" "}
                    <span className="font-medium text-foreground">{target.name}</span>
                </>
            }
            confirmLabel="รวม"
            onConfirm={() => onConfirm(last)}
        >
            <p className="text-xs text-muted-foreground">
                ชื่อ {source.name} จะเป็นชื่อเรียกอื่นของ {target.name} ส่วนที่อยู่ ไอคอน และรัศมีจะใช้ของ {target.name}
            </p>
        </ConfirmDialog>
    );
}
