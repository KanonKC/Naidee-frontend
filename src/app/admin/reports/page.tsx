import { ReportsView } from "@/components/admin/reports/reports-view";
import { venueIcons } from "@/lib/admin/venue-icons";

export default function AdminReportsPage() {
    return <ReportsView icons={venueIcons()} />;
}
