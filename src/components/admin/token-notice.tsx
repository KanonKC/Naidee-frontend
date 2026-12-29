import Link from "next/link";
import type { InstagramTokenStatus } from "@/lib/admin/api";
import { formatRelative, formatTime } from "@/components/admin/format";

const PROBLEM: Record<NonNullable<InstagramTokenStatus["reason"]>, { title: string; fix: string }> = {
    missing: { title: "ยังไม่ได้ตั้ง Instagram access token", fix: "ใส่ token ในหน้า Config ระบบจะตรวจให้ทันทีหลังบันทึก" },
    rejected: { title: "Instagram access token หมดอายุหรือใช้ไม่ได้", fix: "ออก token ใหม่แล้วใส่ในหน้า Config ระบบจะตรวจให้ทันทีหลังบันทึก" },
    permission: { title: "Instagram access token ไม่มีสิทธิ์ที่ต้องใช้", fix: "ตรวจสิทธิ์ของ token และ app ใน Meta แล้วกด Run Ingest เพื่อลองใหม่ หรือเปลี่ยน token ในหน้า Config" }
};

/** Says that the ingestion service is up but cannot fetch posts. Shows nothing while the token works or its state is not known. */
export function TokenNotice({ token }: { token: InstagramTokenStatus | null | undefined }) {
    if (token?.state !== "unusable") return null;
    const problem = PROBLEM[token.reason ?? "rejected"];

    return (
        <div role="alert" className="space-y-1 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">Ingestion เปิดอยู่ แต่ยังไม่พร้อมใช้งาน: {problem.title}</p>
            <p>ดึงโพสต์ใหม่จาก Instagram ไม่ได้ ส่วน Filter และ Process ยังทำงานกับโพสต์ที่มีอยู่</p>
            <p>
                {problem.fix}{" "}
                <Link href="/admin/config#group-instagram" className="font-medium underline underline-offset-2">
                    เปิด Config ของ Instagram
                </Link>
            </p>
            <p className="text-xs break-words text-amber-800">
                {token.since ? `เป็นแบบนี้ตั้งแต่ ${formatTime(token.since)}` : ""}
                {token.checked_at ? ` ตรวจล่าสุด ${formatRelative(token.checked_at)}` : ""}
                {token.message && token.reason !== "missing" ? ` Instagram ตอบว่า: ${token.message}${token.code ? ` (code ${token.code})` : ""}` : ""}
            </p>
        </div>
    );
}
