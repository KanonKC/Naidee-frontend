"use client";

import { useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDateTime } from "@/components/admin/format";
import { EventFields } from "@/components/admin/reports/event-fields";
import { TopicLabels } from "@/components/admin/reports/topic-labels";
import { EMPTY_VENUE_FORM, Field, FIELD, readVenueForm, toVenueForm, VenueFields, venueChanges, type VenueForm } from "@/components/admin/venues/venue-form";
import { AdminApiError, adminFetch } from "@/lib/admin/api";
import { eventChanges, eventFormErrors, fieldLabel, toEventForm, valueText, type CorrectionEntry, type EventForm, type InboxItem } from "@/lib/admin/reports";
import { matchesVenue, nameTakenBy, parsePin, type AdminVenue, type VenueList } from "@/lib/admin/venues";

/** Venue choice for a place that is not in the list yet. */
const NEW = "new";

interface Props {
    venues: VenueList;
    icons: string[];
    /** What the last save did. */
    notice: string | null;
    /** `close`: nothing is left to do on this event. */
    onDone: (notice: string, close: boolean) => void;
}

export function ReportSheet({ item, onClose, ...rest }: Props & { item: InboxItem | null; onClose: () => void }) {
    return (
        <Sheet open={item !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
                {/* A save adds corrections, and the form starts again from what was saved. */}
                {item ? <ReportEditor key={`${item.event.id}:${item.corrections.length}`} item={item} {...rest} /> : null}
            </SheetContent>
        </Sheet>
    );
}

function ReportEditor({ item, venues: { data: venues, default_radius_m: defaultRadius }, icons, notice, onDone }: Props & { item: InboxItem }) {
    const { event, reports, corrections } = item;
    const [form, setForm] = useState<EventForm>(() => toEventForm(event));
    const [venueId, setVenueId] = useState(event.venue_id);
    const [venueForm, setVenueForm] = useState<VenueForm>(() => venueFormOf(venues, event.venue_id));
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const venue = venues.find((entry) => entry.id === venueId) ?? null;
    const venueValid = venueId === null || readVenueForm(venueForm, defaultRadius).valid;
    const valid = Object.keys(eventFormErrors(form)).length === 0 && venueValid;
    const changes = valid ? eventChanges(event, form) : {};
    if (venueId !== NEW && venueId !== event.venue_id) changes.venue_id = venueId;
    const venueEdits = valid && venue ? venueChanges(venue, venueForm) : {};
    const venueEdited = Object.keys(venueEdits).length > 0;
    const dirty = Object.keys(changes).length > 0 || venueEdited || venueId === NEW;
    const openIds = reports.filter((report) => report.status === "open").map((report) => report.id);

    function pickVenue(id: string | null) {
        setError(null);
        setVenueId(id);
        setVenueForm(venueFormOf(venues, id));
    }

    async function run(action: () => Promise<unknown>, notice: string, close: boolean) {
        setBusy(true);
        setError(null);
        try {
            await action();
            onDone(notice, close);
        } catch (err) {
            const takenBy = err instanceof AdminApiError ? nameTakenBy(err.body) : null;
            const other = venues.find((entry) => entry.id === takenBy);
            setError(other ? `ยังไม่ได้บันทึก เพราะชื่อนี้เป็นของ ${other.name} อยู่แล้ว ให้เลือกสถานที่นั้นแทน` : (err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    function save(close: boolean) {
        const pin = parsePin(venueForm.pin) ?? null;
        const body = {
            event: changes,
            ...(venueId === NEW
                ? { new_venue: { name: venueForm.name.trim(), name_th: venueForm.name_th.trim() || null, address_text: venueForm.address_text.trim() || null, lat: pin?.lat ?? null, lng: pin?.lng ?? null } }
                : venue && venueEdited
                  ? { venue: { id: venue.id, ...venueEdits } }
                  : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            report_ids: close ? openIds : []
        };
        return run(() => adminFetch(`events/${event.id}`, { method: "PATCH", body }), close ? "บันทึกและปิดเรื่องแล้ว" : "บันทึกแล้ว", close);
    }

    return (
        <>
            <SheetHeader className="border-b pr-12">
                <SheetTitle className="truncate">{event.title ?? "ไม่มีชื่องาน"}</SheetTitle>
                <SheetDescription render={<div />} className="flex flex-wrap items-center gap-2">
                    <TopicLabels reports={reports} />
                    <span>แจ้งล่าสุด {formatDateTime(reports[0].created_at)}</span>
                </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 space-y-8 overflow-y-auto p-4">
                <Post event={event} />

                <section className="space-y-5">
                    <h3 className="text-base font-semibold">ข้อมูลอีเวนต์</h3>
                    <EventFields
                        form={form}
                        onChange={(change) => {
                            setError(null);
                            setForm((current) => ({ ...current, ...change }));
                        }}
                    />
                </section>

                <section className="space-y-5 border-t pt-6">
                    <h3 className="text-base font-semibold">สถานที่</h3>
                    <VenuePicker venues={venues} value={venueId} venue={venue} savedId={event.venue_id} onPick={pickVenue} />
                    {venue && venueEdited && venue.event_count > 1 ? (
                        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                            มี {venue.event_count} event ใช้สถานที่นี้อยู่ การแก้ด้านล่างจะมีผลกับทุก event ถ้างานนี้แค่จัดคนละที่ ให้กดเปลี่ยนสถานที่แทน
                        </p>
                    ) : null}
                    {venueId !== null ? (
                        <VenueFields
                            key={venueId}
                            form={venueForm}
                            onChange={(change) => {
                                setError(null);
                                setVenueForm((current) => ({ ...current, ...change }));
                            }}
                            venues={venues}
                            selfId={venueId}
                            defaultRadius={defaultRadius}
                            icons={icons}
                            isNew={venueId === NEW}
                        />
                    ) : null}
                </section>

                <section className="border-t pt-6">
                    <Field label="ผิดเพราะอะไร (ไม่บังคับ)" hint="เก็บไว้กับบันทึกการแก้ เพื่อใช้สอน AI ภายหลัง">
                        <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={2} placeholder="เช่น อ่านวันเปิดรับสมัครเป็นวันจัดงาน" className={`${FIELD} h-auto py-2`} />
                    </Field>
                </section>

                {corrections.length > 0 ? <History corrections={corrections} /> : null}
            </div>

            <div className="space-y-2 border-t p-4">
                {error ? (
                    <p role="alert" className="text-sm break-words text-red-700">
                        {error}
                    </p>
                ) : notice && !dirty ? (
                    <p role="status" className="text-sm text-emerald-700">
                        {notice}
                    </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                    {openIds.length > 0 ? (
                        <>
                            <Button size="lg" disabled={busy || !valid || !dirty} onClick={() => void save(true)}>
                                {busy ? "กำลังบันทึก..." : "บันทึกและปิดเรื่อง"}
                            </Button>
                            <Button size="lg" variant="outline" disabled={busy || !valid || !dirty} onClick={() => void save(false)}>
                                บันทึกไว้ก่อน
                            </Button>
                            {dirty ? null : (
                                <Button
                                    size="lg"
                                    variant="ghost"
                                    className="ml-auto"
                                    disabled={busy}
                                    onClick={() => void run(() => adminFetch(`events/${event.id}/reports/dismiss`, { method: "POST", body: { report_ids: openIds } }), "ปิดเรื่องแล้ว", true)}
                                >
                                    ปิดเรื่องโดยไม่แก้
                                </Button>
                            )}
                        </>
                    ) : (
                        <Button size="lg" disabled={busy || !valid || !dirty} onClick={() => void save(false)}>
                            {busy ? "กำลังบันทึก..." : "บันทึก"}
                        </Button>
                    )}
                </div>
            </div>
        </>
    );
}

function venueFormOf(venues: AdminVenue[], id: string | null): VenueForm {
    const venue = venues.find((entry) => entry.id === id);
    return venue ? toVenueForm(venue) : EMPTY_VENUE_FORM;
}

/** The source to check the fields against. */
function Post({ event: { post } }: { event: InboxItem["event"] }) {
    return (
        <section className="flex gap-3 rounded-md border bg-muted/30 p-3">
            {post.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.image_url} alt="" className="size-24 shrink-0 rounded object-cover" />
            ) : null}
            <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs text-muted-foreground">
                    @{post.username} โพสต์เมื่อ {formatDateTime(post.posted_at)}
                </p>
                <p className="max-h-40 overflow-y-auto text-sm break-words whitespace-pre-wrap">{post.caption ?? "ไม่มีแคปชัน"}</p>
                <a href={post.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                    เปิดโพสต์บน Instagram <ExternalLinkIcon className="size-3.5" />
                </a>
            </div>
        </section>
    );
}

/** Which venue the event is at, and changing it to another or a new one. */
function VenuePicker({ venues, value, venue, savedId, onPick }: { venues: AdminVenue[]; value: string | null; venue: AdminVenue | null; savedId: string | null; onPick: (id: string | null) => void }) {
    const [picking, setPicking] = useState(false);
    const [query, setQuery] = useState("");
    const matches = query.trim() ? venues.filter((entry) => entry.id !== value && matchesVenue(entry, query.trim())).slice(0, 6) : [];

    function pick(id: string | null) {
        onPick(id);
        setPicking(false);
        setQuery("");
    }

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{value === NEW ? "สถานที่ใหม่" : venue ? venue.name : "ไม่มีสถานที่ (ไม่ขึ้นบนแผนที่)"}</span>
                    {venue ? <span className="block text-xs text-muted-foreground">{venue.event_count} event</span> : null}
                </span>
                {value !== savedId ? (
                    <Button type="button" size="sm" variant="ghost" onClick={() => pick(savedId)}>
                        กลับไปที่เดิม
                    </Button>
                ) : null}
                <Button type="button" size="sm" variant="outline" aria-expanded={picking} onClick={() => setPicking((open) => !open)}>
                    เปลี่ยนสถานที่
                </Button>
            </div>
            {picking ? (
                <div className="space-y-2">
                    <input type="search" autoFocus aria-label="ค้นหาสถานที่" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาสถานที่ที่ถูกต้อง" className={FIELD} />
                    {query.trim() && matches.length === 0 ? <p className="text-xs text-muted-foreground">ไม่พบสถานที่</p> : null}
                    {matches.length > 0 ? (
                        <ul className="divide-y rounded-md border">
                            {matches.map((entry) => (
                                <li key={entry.id}>
                                    <button type="button" className="w-full px-3 py-2 text-left hover:bg-muted/40" onClick={() => pick(entry.id)}>
                                        <span className="block truncate text-sm">{entry.name}</span>
                                        <span className="block truncate text-xs text-muted-foreground">{entry.address_text ?? "ไม่มีที่อยู่"}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <div className="flex gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => pick(NEW)}>
                            สร้างสถานที่ใหม่
                        </Button>
                        {value !== null ? (
                            <Button type="button" size="sm" variant="ghost" onClick={() => pick(null)}>
                                ไม่ระบุสถานที่
                            </Button>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function History({ corrections }: { corrections: CorrectionEntry[] }) {
    return (
        <section className="space-y-2 border-t pt-6">
            <h3 className="text-base font-semibold">บันทึกการแก้ ({corrections.length})</h3>
            <ul className="divide-y rounded-md border">
                {corrections.map((entry) => (
                    <li key={entry.id} className="space-y-0.5 px-3 py-2 text-sm">
                        <p className="break-words">
                            <span className="font-medium">{fieldLabel(entry)}</span>: <span className="text-muted-foreground line-through">{valueText(entry.old_value)}</span> เป็น {valueText(entry.new_value)}
                        </p>
                        <p className="text-xs break-words text-muted-foreground">
                            {formatDateTime(entry.created_at)}
                            {entry.actor ? ` โดย ${entry.actor}` : ""}
                            {entry.note ? ` · ${entry.note}` : ""}
                        </p>
                    </li>
                ))}
            </ul>
        </section>
    );
}
