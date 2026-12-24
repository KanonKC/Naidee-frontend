"use client";

import { Tabs } from "@base-ui/react/tabs";
import { FootprintsIcon, TrainFrontIcon } from "lucide-react";
import type { NearbyLine, NearbyStop } from "@/lib/nearby-stations";

/** BTS/MRT stations within walking distance of the venue, one tab per line. */
export function NearbyStations({ lines }: { lines: NearbyLine[] }) {
    return (
        <section className="mt-3 flex flex-col gap-3 rounded-[20px] bg-card p-3.5 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-2">
                <TrainFrontIcon className="size-5 shrink-0 text-primary" />
                <h2 className="text-[17px] leading-normal font-semibold">สถานีรถไฟฟ้าใกล้ที่นี่</h2>
            </div>
            {lines.length === 1 ? (
                <>
                    <div className="flex items-center gap-2 text-[15px] font-semibold">
                        <LineDot color={lines[0].color} />
                        {lines[0].fullName}
                    </div>
                    <StopList line={lines[0]} />
                </>
            ) : (
                <Tabs.Root defaultValue={lines[0].id} className="flex flex-col gap-3">
                    <Tabs.List
                        aria-label="สายรถไฟฟ้า"
                        className="relative flex gap-1 overflow-x-auto rounded-[20px] bg-muted p-1"
                    >
                        {lines.map((line) => (
                            <Tabs.Tab
                                key={line.id}
                                value={line.id}
                                className="flex min-h-13 flex-[1_0_auto] cursor-pointer items-center justify-center gap-2 rounded-[16px] px-2 py-1 text-left whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-active:bg-card data-active:shadow-[0_1px_4px_rgba(67,20,7,.16)]"
                            >
                                <LineDot color={line.color} />
                                <span className="flex flex-col">
                                    <span className="text-[15px] leading-[1.45] font-semibold">{line.name}</span>
                                    <span className="text-[13px] leading-[1.45] text-[var(--naidee-stone-600)] tabular-nums">
                                        เริ่มที่ {line.stops[0].walkMin} นาที
                                    </span>
                                </span>
                            </Tabs.Tab>
                        ))}
                    </Tabs.List>
                    {lines.map((line) => (
                        <Tabs.Panel key={line.id} value={line.id} className="outline-none">
                            <StopList line={line} />
                        </Tabs.Panel>
                    ))}
                </Tabs.Root>
            )}
        </section>
    );
}

function LineDot({ color }: { color: string }) {
    return <span className="size-3.5 shrink-0 rounded-full" style={{ background: color }} />;
}

function StopList({ line }: { line: NearbyLine }) {
    return (
        <ul className="flex flex-col gap-2">
            {line.stops.map((stop) => (
                <li
                    key={stop.name}
                    className="flex min-h-15 items-center gap-3 rounded-[16px] bg-muted py-[7px] pr-3 pl-2"
                >
                    <StationBadge stop={stop} color={line.color} />
                    <div className="min-w-0 flex-1">
                        <div className="text-[15px] leading-[1.45] font-semibold text-balance">{stop.name}</div>
                        {stop.otherLines.length > 0 && (
                            <div className="text-[13px] leading-normal text-[var(--naidee-stone-600)]">
                                มี {stop.otherLines.map((other) => other.name).join(" และ ")} ด้วย
                            </div>
                        )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        <FootprintsIcon className="size-[18px] text-muted-foreground" aria-hidden />
                        <span className="text-[17px] font-bold tabular-nums">
                            <span className="sr-only">เดิน </span>
                            {stop.walkMin} นาที
                        </span>
                    </div>
                </li>
            ))}
        </ul>
    );
}

/** The station code as on BTS/MRT signs: a white circle ringed in the colours of its lines. */
function StationBadge({ stop, color }: { stop: NearbyStop; color: string }) {
    const colors = [color, ...stop.otherLines.map((other) => other.color)];
    const bands = colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`);
    return (
        <span
            className="flex size-[46px] shrink-0 items-center justify-center rounded-full"
            style={{ background: `linear-gradient(to right, ${bands.join(", ")})` }}
        >
            <span className="flex size-[38px] items-center justify-center rounded-full bg-white text-[13px] leading-none font-bold tracking-[-.01em] text-[var(--naidee-stone-900)]">
                {stop.code ?? <TrainFrontIcon className="size-4" aria-hidden />}
            </span>
        </span>
    );
}
