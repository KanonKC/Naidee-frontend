import type { Metadata } from "next";
import { DayTripOff, dayTripEnabled } from "@/app/trip/enabled";
import { TripPlanner } from "@/components/day-trip/trip-planner";

export const metadata: Metadata = { title: "แก้ไขทริป — ไหนดี", robots: { index: false, follow: false } };

export default async function EditTripPage({ params }: PageProps<"/trip/[token]/edit">) {
    const { token } = await params;
    if (!(await dayTripEnabled())) return <DayTripOff />;
    return <TripPlanner editShareToken={token} />;
}
