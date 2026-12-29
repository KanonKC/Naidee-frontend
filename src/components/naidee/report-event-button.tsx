"use client";

import { useState } from "react";
import { CalendarIcon, CircleCheckIcon, FlagIcon, MapPinIcon } from "lucide-react";
import { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { reportEvent, type ReportTopic } from "@/lib/api";

const TOPICS: { id: ReportTopic; label: string; hint: string; icon: typeof FlagIcon }[] = [
    { id: "venue", label: "ข้อมูลสถานที่ผิด", hint: "ชื่อ ที่อยู่ หรือหมุดบนแผนที่ไม่ตรง", icon: MapPinIcon },
    { id: "event", label: "ข้อมูลอีเวนต์ผิด", hint: "ชื่องาน วันเวลา ราคา หรือรายละเอียดไม่ตรง", icon: CalendarIcon }
];

/** Small link on an event's detail to say that something in it is wrong. */
export function ReportEventButton({ eventId }: { eventId: string }) {
    const [open, setOpen] = useState(false);
    const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

    async function send(topic: ReportTopic) {
        setState("sending");
        try {
            await reportEvent(eventId, topic);
            setState("sent");
        } catch {
            setState("failed");
        }
    }

    return (
        <div className="mt-3 flex justify-center">
            <button
                type="button"
                onClick={() => {
                    setState("idle");
                    setOpen(true);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 px-3 text-xs text-muted-foreground hover:text-foreground"
            >
                <FlagIcon className="size-3.5" /> แจ้งข้อมูลผิด
            </button>
            <AlertDialog open={open} onOpenChange={setOpen}>
                <AlertDialogContent className="max-w-sm">
                    {state === "sent" ? (
                        <div role="status" className="flex flex-col items-center gap-2 py-2 text-center">
                            <CircleCheckIcon className="size-9 text-emerald-600" />
                            <AlertDialogTitle>ขอบคุณที่แจ้ง</AlertDialogTitle>
                            <AlertDialogDescription>ทีมงานจะตรวจสอบและแก้ไขข้อมูลให้ถูกต้อง</AlertDialogDescription>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-1">
                                <AlertDialogTitle>ข้อมูลส่วนไหนผิด</AlertDialogTitle>
                                <AlertDialogDescription>เลือกหัวข้อที่ต้องการแจ้ง</AlertDialogDescription>
                            </div>
                            <div className="grid gap-2">
                                {TOPICS.map((topic) => (
                                    <button
                                        key={topic.id}
                                        type="button"
                                        disabled={state === "sending"}
                                        onClick={() => void send(topic.id)}
                                        className="flex items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted disabled:opacity-50"
                                    >
                                        <topic.icon className="size-5 shrink-0 text-primary" />
                                        <span>
                                            <span className="block font-medium">{topic.label}</span>
                                            <span className="block text-xs text-muted-foreground">{topic.hint}</span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                            {state === "failed" ? (
                                <p role="alert" className="text-sm text-red-700">
                                    ส่งไม่สำเร็จ ลองใหม่อีกครั้ง
                                </p>
                            ) : null}
                        </>
                    )}
                    <AlertDialogClose render={<Button variant="outline" size="lg" />}>{state === "sent" ? "ปิด" : "ยกเลิก"}</AlertDialogClose>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
