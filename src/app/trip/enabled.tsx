import Link from "next/link";

const API_URL = process.env.API_URL ?? "http://localhost:8081";

/** Asks core-api whether an admin has Day Trip on. Unreachable counts as off. */
export async function dayTripEnabled(): Promise<boolean> {
    try {
        const res = await fetch(`${API_URL}/api/map-config`, { cache: "no-store" });
        if (!res.ok) return false;
        const body = await res.json();
        return body?.data?.day_trip_enabled === true;
    } catch {
        return false;
    }
}

export function DayTripOff() {
    return (
        <main className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
            <h1 className="text-[18px] font-bold">ทริป 1 วันปิดให้บริการอยู่ตอนนี้</h1>
            <p className="text-[14px] text-muted-foreground">ลองกลับมาใหม่ภายหลังนะ ระหว่างนี้ดูงานบนแผนที่ได้ตามปกติ</p>
            <Link href="/" className="text-[14px] font-semibold" style={{ color: "var(--primary)" }}>
                กลับไปหน้าแผนที่
            </Link>
        </main>
    );
}
