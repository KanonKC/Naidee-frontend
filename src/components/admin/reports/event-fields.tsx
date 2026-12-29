"use client";

import { Field, FIELD } from "@/components/admin/venues/venue-form";
import { eventFormErrors, type EventForm } from "@/lib/admin/reports";
import { CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";

export function EventFields({ form, onChange }: { form: EventForm; onChange: (change: Partial<EventForm>) => void }) {
    const errors = eventFormErrors(form);

    function toggleCategory(id: string) {
        onChange({ categories: form.categories.includes(id) ? form.categories.filter((entry) => entry !== id) : [...form.categories, id] });
    }

    return (
        <>
            <Field label="ชื่องาน">
                <input value={form.title} onChange={(event) => onChange({ title: event.target.value })} maxLength={500} className={FIELD} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
                <DateTime label="เริ่ม" error={errors.start} date={form.start_date} time={form.start_time} onDate={(start_date) => onChange({ start_date })} onTime={(start_time) => onChange({ start_time })} />
                <DateTime label="จบ" error={errors.end} date={form.end_date} time={form.end_time} onDate={(end_date) => onChange({ end_date })} onTime={(end_time) => onChange({ end_time })} />
            </div>

            <Field label="จุดในสถานที่" hint="เช่น ชั้น 5 หรือห้องออดิทอเรียม">
                <input value={form.address_detail} onChange={(event) => onChange({ address_detail: event.target.value })} maxLength={500} className={FIELD} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-[6rem_6rem_minmax(0,1fr)]">
                <Field label="ราคาต่ำสุด" error={errors.price}>
                    <input value={form.price_min} onChange={(event) => onChange({ price_min: event.target.value })} aria-invalid={Boolean(errors.price)} inputMode="numeric" className={FIELD} />
                </Field>
                <Field label="ราคาสูงสุด">
                    <input value={form.price_max} onChange={(event) => onChange({ price_max: event.target.value })} aria-invalid={Boolean(errors.price)} inputMode="numeric" className={FIELD} />
                </Field>
                <Field label="ข้อความราคา" hint="ข้อความที่แสดงบนหน้าเว็บ">
                    <input value={form.price_text} onChange={(event) => onChange({ price_text: event.target.value })} maxLength={500} className={FIELD} />
                </Field>
            </div>

            <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">หมวดหมู่</legend>
                <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map(({ id, label }) => {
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

            <Field label="แท็ก" hint="คั่นด้วยเครื่องหมายจุลภาค">
                <input value={form.tags} onChange={(event) => onChange({ tags: event.target.value })} className={FIELD} />
            </Field>
            <Field label="ลิงก์ลงทะเบียน" error={errors.url}>
                <input value={form.registration_url} onChange={(event) => onChange({ registration_url: event.target.value })} aria-invalid={Boolean(errors.url)} inputMode="url" placeholder="https://" maxLength={2000} className={FIELD} />
            </Field>

            <Field label="การแสดงผล">
                <select value={form.review_status} onChange={(event) => onChange({ review_status: event.target.value as EventForm["review_status"] })} className={FIELD}>
                    <option value="approved">แสดงบนเว็บ</option>
                    <option value="pending">รอตรวจ (ไม่แสดง)</option>
                    <option value="rejected">ซ่อน</option>
                </select>
            </Field>
            <label className="flex items-start gap-3 rounded-md border p-3">
                <input type="checkbox" checked={!form.is_event} onChange={(event) => onChange({ is_event: !event.target.checked })} className="mt-0.5 size-4" />
                <span className="text-sm">
                    โพสต์นี้ไม่ใช่อีเวนต์
                    <span className="block text-xs text-muted-foreground">เอาออกจากเว็บ และบันทึกว่า AI คัดโพสต์นี้ผิด</span>
                </span>
            </label>
        </>
    );
}

function DateTime({ label, error, date, time, onDate, onTime }: { label: string; error?: string; date: string; time: string; onDate: (value: string) => void; onTime: (value: string) => void }) {
    return (
        <fieldset className="min-w-0 space-y-1.5">
            <legend className="text-sm font-medium">{label}</legend>
            <div className="flex gap-2">
                <input type="date" aria-label={`วันที่${label}`} value={date} onChange={(event) => onDate(event.target.value)} aria-invalid={Boolean(error)} className={cn(FIELD, "min-w-0 flex-1")} />
                <input type="time" aria-label={`เวลา${label}`} value={time} onChange={(event) => onTime(event.target.value)} aria-invalid={Boolean(error)} className={cn(FIELD, "w-28 shrink-0")} />
            </div>
            <p className={`text-xs ${error ? "text-red-700" : "text-muted-foreground"}`}>{error ?? "เว้นเวลาไว้ถ้าไม่รู้"}</p>
        </fieldset>
    );
}
