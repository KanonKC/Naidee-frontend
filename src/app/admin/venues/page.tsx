import { VenuesView } from "@/components/admin/venues/venues-view";
import { venueIcons } from "@/lib/admin/venue-icons";

export default function AdminVenuesPage() {
    return <VenuesView icons={venueIcons()} />;
}
