import type { Metadata } from "next";
import { TripPlanner } from "@/components/day-trip/trip-planner";

export const metadata: Metadata = {
    title: "วางแผนทริป 1 วัน — ไหนดี",
    description: "เลือกงานที่อยากไปในวันเดียว แล้วให้ไหนดีจัดลำดับ เวลา และการเดินทางด้วย BTS/MRT"
};

export default function TripPage() {
    return <TripPlanner />;
}
