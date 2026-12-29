import { readdirSync } from "node:fs";
import { join } from "node:path";

/** Server only. Read at build time: a new icon ships with the site anyway. */
export function venueIcons(): string[] {
    return readdirSync(join(process.cwd(), "public/venue-icons"))
        .filter((file) => /^[a-z0-9-]+\.(png|webp)$/.test(file))
        .sort();
}
