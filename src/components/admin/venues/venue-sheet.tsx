"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ConfirmDialog } from "@/components/admin/config/confirm-dialog";
import { Field, FIELD, readVenueForm, toVenueForm, VenueFields, venueChanges, type VenueForm } from "@/components/admin/venues/venue-form";
import { AdminApiError, adminFetch } from "@/lib/admin/api";
import { matchesVenue, mergePair, nameTakenBy, pinOf, venuesWithin, type AdminVenue, type MergePair } from "@/lib/admin/venues";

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

function VenueEditor({ venue, venues, defaultRadius, icons, onSelect, onChanged }: Props & { venue: AdminVenue }) {
    const [form, setForm] = useState<VenueForm>(() => toVenueForm(venue));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [merging, setMerging] = useState<MergePair | null>(null);

    const { pin, radius, valid } = readVenueForm(form, defaultRadius);
    const changes = valid ? venueChanges(venue, form) : {};
    const dirty = Object.keys(changes).length > 0;
    const inside = pin ? venuesWithin(venues, venue.id, pin, radius) : [];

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
                <VenueFields
                    form={form}
                    onChange={(change) => {
                        setMessage(null);
                        setForm((current) => ({ ...current, ...change }));
                    }}
                    venues={venues}
                    selfId={venue.id}
                    defaultRadius={defaultRadius}
                    icons={icons}
                >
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
                </VenueFields>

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
