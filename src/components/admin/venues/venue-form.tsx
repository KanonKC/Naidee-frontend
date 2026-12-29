"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPin, MAX_RADIUS_M, parsePin, pinOf, type AdminVenue } from "@/lib/admin/venues";

// Leaflet touches window on import.
const VenueMap = dynamic(() => import("@/components/admin/venues/venue-map"), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> });

export const FIELD =
    "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-red-500";

/** A venue's fields as typed. */
export interface VenueForm {
    name: string;
    name_th: string;
    address_text: string;
    pin: string;
    marker_icon: string;
    radius_m: string;
}

export const EMPTY_VENUE_FORM: VenueForm = { name: "", name_th: "", address_text: "", pin: "", marker_icon: "", radius_m: "" };

export function toVenueForm(venue: AdminVenue): VenueForm {
    return {
        name: venue.name,
        name_th: venue.name_th ?? "",
        address_text: venue.address_text ?? "",
        pin: formatPin(pinOf(venue)),
        marker_icon: venue.marker_icon ?? "",
        radius_m: venue.radius_m?.toString() ?? ""
    };
}

/** pin is undefined when unreadable. */
export function readVenueForm(form: VenueForm, defaultRadius: number) {
    const pin = parsePin(form.pin);
    const radiusText = form.radius_m.trim();
    const radiusValid = !radiusText || (/^\d+$/.test(radiusText) && Number(radiusText) >= 1 && Number(radiusText) <= MAX_RADIUS_M);
    const radius = radiusText && radiusValid ? Number(radiusText) : defaultRadius;
    return { pin, radius, radiusValid, valid: form.name.trim() !== "" && pin !== undefined && radiusValid };
}

/** The PATCH fields that differ from the saved venue. Call only with a valid form. */
export function venueChanges(venue: AdminVenue, form: VenueForm): Record<string, unknown> {
    const saved = toVenueForm(venue);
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

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
    return (
        <label className="block space-y-1.5">
            <span className="block text-sm font-medium">{label}</span>
            {children}
            {error ? <span className="block text-xs text-red-700">{error}</span> : hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
        </label>
    );
}

/** Map and inputs for every field of a venue. `children` go below the pin and radius. */
export function VenueFields({
    form,
    onChange,
    venues,
    selfId,
    defaultRadius,
    icons,
    isNew = false,
    children
}: {
    form: VenueForm;
    onChange: (change: Partial<VenueForm>) => void;
    venues: AdminVenue[];
    selfId: string;
    defaultRadius: number;
    icons: string[];
    /** Leaves out what only a saved venue has. */
    isNew?: boolean;
    children?: React.ReactNode;
}) {
    const { pin, radius, radiusValid } = readVenueForm(form, defaultRadius);
    // An icon already in use may live outside this site's own folder.
    const iconOptions = [...new Set([...icons, ...venues.flatMap((entry) => entry.marker_icon ?? [])])].sort();

    return (
        <>
            <div className="space-y-1.5">
                <div className="relative z-0 h-64 overflow-hidden rounded-md border">
                    <VenueMap pin={pin ?? null} radius={radius} selfId={selfId} venues={venues} onMove={(next) => onChange({ pin: formatPin(next) })} />
                </div>
                <p className="text-xs text-muted-foreground">
                    {pin ? "ลากหมุดหรือคลิกบนแผนที่เพื่อย้าย" : "คลิกบนแผนที่เพื่อปักหมุด"} วงกลมคือรัศมี จุดสีส้มคือสถานที่อื่นที่อยู่ในวง
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
                <Field label="พิกัด (lat, lng)" error={pin === undefined ? "ใช้รูปแบบ 13.7467, 100.5349" : null} hint="วางพิกัดที่คัดลอกจาก Google Maps ได้เลย">
                    <input value={form.pin} onChange={(event) => onChange({ pin: event.target.value })} aria-invalid={pin === undefined} placeholder="ไม่มีพิกัด" className={`${FIELD} font-mono`} />
                </Field>
                {isNew ? null : (
                    <Field label="รัศมี (เมตร)" error={radiusValid ? null : `ใส่ 1 ถึง ${MAX_RADIUS_M}`} hint={`ว่างไว้ = ${defaultRadius} ม.`}>
                        <input
                            value={form.radius_m}
                            onChange={(event) => onChange({ radius_m: event.target.value })}
                            aria-invalid={!radiusValid}
                            inputMode="numeric"
                            placeholder={String(defaultRadius)}
                            className={FIELD}
                        />
                    </Field>
                )}
            </div>

            {children}

            <Field label="ชื่อ" error={form.name.trim() ? null : "ต้องมีชื่อ"} hint={isNew ? undefined : "ชื่อเดิมจะถูกเก็บเป็นชื่อเรียกอื่นให้เอง"}>
                <input value={form.name} onChange={(event) => onChange({ name: event.target.value })} aria-invalid={!form.name.trim()} maxLength={255} className={FIELD} />
            </Field>
            <Field label="ชื่อไทย" hint="ชื่อที่แสดงบนหน้าเว็บ ถ้าว่างจะใช้ชื่อด้านบน">
                <input value={form.name_th} onChange={(event) => onChange({ name_th: event.target.value })} maxLength={255} className={FIELD} />
            </Field>
            <Field label="ที่อยู่">
                <textarea value={form.address_text} onChange={(event) => onChange({ address_text: event.target.value })} maxLength={500} rows={3} className={`${FIELD} h-auto py-2`} />
            </Field>
            {isNew ? null : (
                <Field label="ไอคอนบนแผนที่">
                    <select value={form.marker_icon} onChange={(event) => onChange({ marker_icon: event.target.value })} className={FIELD}>
                        <option value="">หมุดปกติ</option>
                        {iconOptions.map((icon) => (
                            <option key={icon} value={icon}>
                                {icon}
                            </option>
                        ))}
                    </select>
                </Field>
            )}
        </>
    );
}
