"use client";

import { createPortal } from "react-dom";
import { CoffeeIcon } from "lucide-react";

const DONATE_URL = "https://www.buymeacoffee.com/kanonkc";

/**
 * Floating Buy Me a Coffee link, stacked above the rail button. Not BMC's own widget script:
 * that one pins itself to the page corner, on top of the locate button and the desktop list.
 */
export function DonateButton({ bottomOffset, sheetOpen }: { bottomOffset: string; sheetOpen: boolean }) {
    return createPortal(
        <a
            href={DONATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="สนับสนุนเราที่ Buy Me a Coffee"
            title="Support me on Buy me a coffee!"
            // Above an open sheet a third button would reach the filter bar on small phones.
            className={`fixed right-3 z-50 flex size-12 items-center justify-center rounded-full lg:right-[432px] ${sheetOpen ? "max-lg:hidden" : ""}`}
            style={{
                bottom: `calc(${bottomOffset} + 120px)`,
                background: "#FF813F",
                color: "#fff",
                boxShadow: "var(--shadow-float)",
                transition: "bottom 280ms cubic-bezier(0.32,0.72,0,1)"
            }}
        >
            <CoffeeIcon className="size-5.5" />
        </a>,
        document.body
    );
}
