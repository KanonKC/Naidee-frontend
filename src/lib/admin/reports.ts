import type { ReportTopic } from "@/lib/api";

export interface ReportedEvent {
    id: string;
    venue_id: string | null;
    venue_name: string | null;
    is_event: boolean;
    title: string | null;
    address_detail: string | null;
    start_at: string | null;
    end_at: string | null;
    start_time_known: boolean;
    end_time_known: boolean;
    price_text: string | null;
    price_min: number | null;
    price_max: number | null;
    categories: string[];
    tags: string[];
    registration_url: string | null;
    review_status: "pending" | "approved" | "rejected" | "auto_published";
    confidence: string;
    post: { caption: string | null; permalink: string; posted_at: string; username: string; image_url: string | null };
}

export interface EventReport {
    id: string;
    topic: ReportTopic;
    /** dismissed: nothing was wrong. */
    status: "open" | "fixed" | "dismissed";
    created_at: string;
    closed_at: string | null;
    closed_by: string | null;
}

export interface CorrectionEntry {
    id: string;
    entity_type: "event" | "venue";
    field: string;
    old_value: unknown;
    new_value: unknown;
    note: string | null;
    actor: string | null;
    created_at: string;
}

/** Everything about one reported event. The newest report comes first. */
export interface InboxItem {
    event: ReportedEvent;
    reports: EventReport[];
    corrections: CorrectionEntry[];
}

/** Window event: reports were closed, so the count in the menu is out of date. */
export const REPORTS_CHANGED = "naidee:reports-changed";

export const TOPIC_LABEL: Record<ReportTopic, string> = { venue: "สถานที่ผิด", event: "ข้อมูลอีเวนต์ผิด" };

const FIELD_LABEL: Record<string, string> = {
    "event.is_event": "เป็นอีเวนต์",
    "event.title": "ชื่องาน",
    "event.address_detail": "จุดในสถานที่",
    "event.start_at": "เริ่ม",
    "event.end_at": "จบ",
    "event.start_time_known": "รู้เวลาเริ่ม",
    "event.end_time_known": "รู้เวลาจบ",
    "event.price_text": "ข้อความราคา",
    "event.price_min": "ราคาต่ำสุด",
    "event.price_max": "ราคาสูงสุด",
    "event.categories": "หมวดหมู่",
    "event.tags": "แท็ก",
    "event.registration_url": "ลิงก์ลงทะเบียน",
    "event.review_status": "การแสดงผล",
    "event.venue_id": "สถานที่ของงาน",
    "venue.name": "ชื่อสถานที่",
    "venue.name_th": "ชื่อไทยของสถานที่",
    "venue.address_text": "ที่อยู่",
    "venue.lat": "ละติจูด",
    "venue.lng": "ลองจิจูด",
    "venue.marker_icon": "ไอคอน",
    "venue.radius_m": "รัศมี"
};

export const fieldLabel = (entry: CorrectionEntry) => FIELD_LABEL[`${entry.entity_type}.${entry.field}`] ?? entry.field;

export function valueText(value: unknown): string {
    if (value === null || value === "") return "ว่าง";
    if (typeof value === "boolean") return value ? "ใช่" : "ไม่ใช่";
    if (Array.isArray(value)) return value.join(", ") || "ว่าง";
    if (typeof value === "object") return String((value as { name?: string }).name ?? JSON.stringify(value));
    // Bangkok time, as in "2027-01-02T19:00:00+07:00".
    const time = typeof value === "string" ? /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}):\d{2}\+07:00$/.exec(value) : null;
    return time ? `${time[1]} ${time[2]}` : String(value);
}

/** An event's fields as typed. Dates and times are Bangkok's. */
export interface EventForm {
    title: string;
    start_date: string;
    /** Empty: the time is not known. */
    start_time: string;
    end_date: string;
    end_time: string;
    address_detail: string;
    price_text: string;
    price_min: string;
    price_max: string;
    categories: string[];
    tags: string;
    registration_url: string;
    review_status: "pending" | "approved" | "rejected";
    is_event: boolean;
}

/** "YYYY-MM-DDTHH:MM" on a Bangkok clock. */
const bangkok = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 16) : "");
const instant = (date: string, time: string) => (date ? `${date}T${time || "00:00"}:00+07:00` : null);

export function toEventForm(event: ReportedEvent): EventForm {
    const [start, end] = [bangkok(event.start_at), bangkok(event.end_at)];
    return {
        title: event.title ?? "",
        start_date: start.slice(0, 10),
        start_time: event.start_time_known ? start.slice(11) : "",
        end_date: end.slice(0, 10),
        end_time: event.end_time_known ? end.slice(11) : "",
        address_detail: event.address_detail ?? "",
        price_text: event.price_text ?? "",
        price_min: event.price_min?.toString() ?? "",
        price_max: event.price_max?.toString() ?? "",
        categories: event.categories,
        tags: event.tags.join(", "),
        registration_url: event.registration_url ?? "",
        // Both are on the site; which of the two only says who put it there.
        review_status: event.review_status === "auto_published" ? "approved" : event.review_status,
        is_event: event.is_event
    };
}

const PRICE = /^\d{0,7}$/;
const toPrice = (text: string) => (text.trim() ? Number(text) : null);
const toTags = (text: string) => [...new Set(text.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean))];

/** What is wrong with the form, by the field to show it at. */
export function eventFormErrors(form: EventForm): { start?: string; end?: string; price?: string; url?: string } {
    const [start, end] = [instant(form.start_date, form.start_time), instant(form.end_date, form.end_time)];
    // An end day without a time lasts all of that day.
    const endsBefore = start && end && (form.end_time && form.start_time ? Date.parse(end) < Date.parse(start) : form.end_date < form.start_date);
    const [min, max] = [toPrice(form.price_min), toPrice(form.price_max)];
    return {
        ...(!form.start_date && form.start_time ? { start: "ใส่วันที่ด้วย" } : {}),
        ...(!form.end_date && form.end_time ? { end: "ใส่วันที่ด้วย" } : endsBefore ? { end: "วันจบอยู่ก่อนวันเริ่ม" } : {}),
        ...(!PRICE.test(form.price_min.trim()) || !PRICE.test(form.price_max.trim())
            ? { price: "ใส่เป็นตัวเลขจำนวนเต็ม" }
            : min !== null && max !== null && min > max
              ? { price: "ราคาต่ำสุดต้องไม่เกินราคาสูงสุด" }
              : {}),
        ...(form.registration_url.trim() && !/^https?:\/\/\S+\.\S+/.test(form.registration_url.trim()) ? { url: "ต้องขึ้นต้นด้วย https://" } : {})
    };
}

/** The PATCH fields that differ from the saved event. Call only with a valid form. */
export function eventChanges(event: ReportedEvent, form: EventForm): Record<string, unknown> {
    const saved = toEventForm(event);
    const changes: Record<string, unknown> = {};
    for (const key of ["title", "address_detail", "price_text", "registration_url"] as const) {
        if (form[key].trim() !== saved[key].trim()) changes[key] = form[key].trim() || null;
    }
    for (const key of ["price_min", "price_max"] as const) {
        if (toPrice(form[key]) !== event[key]) changes[key] = toPrice(form[key]);
    }
    for (const side of ["start", "end"] as const) {
        const [date, time] = [form[`${side}_date`], form[`${side}_time`]];
        if (date !== saved[`${side}_date`] || time !== saved[`${side}_time`]) {
            changes[`${side}_at`] = instant(date, time);
            changes[`${side}_time_known`] = Boolean(date && time);
        }
    }
    if (form.categories.join() !== saved.categories.join()) changes.categories = form.categories;
    if (form.tags !== saved.tags) changes.tags = toTags(form.tags);
    if (form.review_status !== saved.review_status) changes.review_status = form.review_status;
    if (form.is_event !== saved.is_event) changes.is_event = form.is_event;
    return changes;
}
