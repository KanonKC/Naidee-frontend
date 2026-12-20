import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata: Metadata = {
    title: "ไหนดี admin",
    robots: { index: false, follow: false }
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
    // The root layout locks body scrolling for the map; admin pages scroll here.
    return (
        <div className="h-full overflow-y-auto bg-muted/30">
            <AdminNav />
            <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        </div>
    );
}
