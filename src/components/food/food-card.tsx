"use client";

import { useState } from "react";
import { TrainFrontIcon } from "lucide-react";
import { categoryColorVar, categoryLabel, categorySoftVar, primaryCategory } from "@/lib/categories";
import { formatEventDate } from "@/lib/format";
import { smallPostImage } from "@/lib/post-image";
import { nearestStationLabel } from "@/lib/transit";
import type { FoodPlace } from "@/lib/types";

interface FoodCardProps {
    place: FoodPlace;
    distance: string | null;
    onClick: () => void;
}

export function FoodCard({ place, distance, onClick }: FoodCardProps) {
    const [imageBroken, setImageBroken] = useState(false);
    const category = primaryCategory(place.categories);
    const color = categoryColorVar(category);
    // The same size as the selected pin's, so that Vercel only has to make it once.
    const image = imageBroken ? null : smallPostImage(place.thumbnail_url, 256);
    const station = nearestStationLabel(place);

    return (
        <button
            type="button"
            onClick={onClick}
            className="block w-full cursor-pointer text-left font-sans transition-transform duration-150 ease-out active:scale-[.97]"
        >
            <div
                className="relative overflow-hidden rounded-[20px]"
                style={{ aspectRatio: "1/1", boxShadow: "var(--shadow-card)", background: categorySoftVar(category) }}
            >
                {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={image}
                        alt=""
                        loading="lazy"
                        onError={() => setImageBroken(true)}
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                ) : (
                    <div
                        className="absolute inset-0 opacity-40"
                        style={{
                            color,
                            backgroundImage: "radial-gradient(currentColor 1.5px,transparent 1.5px)",
                            backgroundSize: "14px 14px"
                        }}
                    />
                )}
                <span
                    className="absolute top-2.5 left-2.5 inline-flex items-center rounded-full px-3 py-0.5 text-xs leading-relaxed font-bold text-white"
                    style={{ background: color }}
                >
                    {categoryLabel(category)}
                </span>
            </div>
            <div className="pt-2.5">
                <div className="line-clamp-2 text-[15px] leading-snug font-semibold text-foreground">{place.name}</div>
                {(place.branch || distance) && (
                    <div className="truncate text-[13px] leading-snug text-muted-foreground">
                        {place.branch}
                        {place.branch && distance && " • "}
                        {distance && <b className="tabular-nums">{distance}</b>}
                    </div>
                )}
                {station && (
                    <div className="mt-0.5 flex items-center gap-1 text-[12px] leading-snug text-muted-foreground">
                        <TrainFrontIcon className="size-3 shrink-0" />
                        <span className="truncate">{station}</span>
                    </div>
                )}
                {place.latest_posted_at && (
                    <div className="mt-0.5 truncate text-[12px] leading-snug text-muted-foreground tabular-nums">
                        โพสต์ {formatEventDate(place.latest_posted_at)}
                    </div>
                )}
            </div>
        </button>
    );
}
