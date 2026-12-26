import { readdirSync } from "node:fs";
import { join } from "node:path";
import { VenuesView } from "@/components/admin/venues/venues-view";

export default function AdminVenuesPage() {
    // Read at build time: a new icon ships with the site anyway.
    const icons = readdirSync(join(process.cwd(), "public/venue-icons"))
        .filter((file) => /^[a-z0-9-]+\.(png|webp)$/.test(file))
        .sort();
    return <VenuesView icons={icons} />;
}
