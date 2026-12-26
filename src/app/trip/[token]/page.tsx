import type { Metadata } from "next";
import { SavedTripView } from "@/components/day-trip/saved-trip";

export const metadata: Metadata = {
    title: "ทริป 1 วัน — ไหนดี",
    // A trip is shared by link only, never listed.
    robots: { index: false, follow: false }
};

export default async function SavedTripPage({ params }: PageProps<"/trip/[token]">) {
    const { token } = await params;
    return <SavedTripView token={token} />;
}
