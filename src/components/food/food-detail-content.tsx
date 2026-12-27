"use client";

import { useEffect, useState } from "react";
import { BanknoteIcon, MapPinIcon, TriangleAlertIcon } from "lucide-react";
import { InfoRow, InstagramIcon } from "@/components/naidee/detail-parts";
import { NearbyStations } from "@/components/naidee/nearby-stations";
import { Skeleton } from "@/components/ui/skeleton";
import { getFoodPlace } from "@/lib/api";
import { categoryColorVar, categoryLabel, categorySoftVar, primaryCategory } from "@/lib/categories";
import { isOldPost, priceLabel } from "@/lib/food/places";
import { formatEventDate } from "@/lib/format";
import { nearbyStations } from "@/lib/nearby-stations";
import type { FoodPlace, FoodPlaceDetail, FoodPost } from "@/lib/types";

interface FoodDetailContentProps {
    /** From the list, so everything but the posts and stations shows at once. */
    place: FoodPlace;
    distance: string | null;
    topLeftAction?: React.ReactNode;
    topRightAction?: React.ReactNode;
    dragHandle?: React.ReactNode;
}

type FetchResult = { id: string; data: FoodPlaceDetail | null };

export function FoodDetailContent({
    place,
    distance,
    topLeftAction,
    topRightAction,
    dragHandle
}: FoodDetailContentProps) {
    const [result, setResult] = useState<FetchResult | null>(null);
    const [brokenImageId, setBrokenImageId] = useState<string | null>(null);
    const [now] = useState(() => new Date());

    useEffect(() => {
        let cancelled = false;
        getFoodPlace(place.id)
            .then((data) => {
                if (!cancelled) setResult({ id: place.id, data });
            })
            .catch(() => {
                if (!cancelled) setResult({ id: place.id, data: null });
            });
        return () => {
            cancelled = true;
        };
    }, [place.id]);

    const current = result?.id === place.id ? result : null;
    const detail = current?.data ?? null;
    const category = primaryCategory(place.categories);
    const color = categoryColorVar(category);
    const image = brokenImageId === place.id ? null : place.thumbnail_url;
    const price = priceLabel(place);
    const stationLines = nearbyStations(detail);

    return (
        <div>
            <div
                className="relative overflow-hidden"
                style={{ aspectRatio: "16/9", background: image ? "var(--muted)" : categorySoftVar(category) }}
            >
                {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={image}
                        alt=""
                        onError={() => setBrokenImageId(place.id)}
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                ) : (
                    <div
                        className="absolute inset-0 opacity-20"
                        style={{
                            color,
                            backgroundImage: "radial-gradient(currentColor 1.5px,transparent 1.5px)",
                            backgroundSize: "14px 14px"
                        }}
                    />
                )}
                <div className="absolute inset-0" style={{ background: "var(--overlay-protect-hero)" }} />
                {dragHandle}
                {topLeftAction && <div className="absolute top-3 left-3">{topLeftAction}</div>}
                {topRightAction && <div className="absolute top-3 right-3">{topRightAction}</div>}
                <div className="absolute right-4 bottom-3.5 left-4 text-white">
                    <div className="flex flex-wrap gap-1.5">
                        {(place.categories.length > 0 ? place.categories : [null]).map((c) => (
                            <span
                                key={c}
                                className="inline-flex items-center rounded-full px-3 py-0.5 text-xs font-bold"
                                style={{ background: categoryColorVar(c) }}
                            >
                                {categoryLabel(c)}
                            </span>
                        ))}
                    </div>
                    <h1 className="mt-1.5 text-[22px] leading-snug font-bold">{place.name}</h1>
                </div>
            </div>

            <div className="px-4 pt-3.5 pb-6">
                <div className="flex flex-col gap-2">
                    <InfoRow icon={<MapPinIcon className="size-5" />}>
                        {place.branch ?? place.address_text ?? "ดูตำแหน่งบนแผนที่"}
                        {distance && (
                            <span className="text-muted-foreground">
                                {" "}
                                • ห่าง <b className="tabular-nums">{distance}</b>
                            </span>
                        )}
                        {place.branch && place.address_text && <div className="text-xs">{place.address_text}</div>}
                        {place.location_precision === "street" && (
                            <div className="text-[13px] text-muted-foreground">
                                หมุดเป็นตำแหน่งโดยประมาณ ร้านอยู่แถวซอยหรือถนนนี้
                            </div>
                        )}
                    </InfoRow>
                    {price && (
                        <InfoRow icon={<BanknoteIcon className="size-5" />}>
                            <span className="tabular-nums">{price}</span>
                        </InfoRow>
                    )}
                </div>

                {isOldPost(place.latest_posted_at, now) && (
                    <div
                        className="mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[13px] leading-relaxed"
                        style={{ background: "var(--warning-soft)", color: "var(--warning)" }}
                    >
                        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
                        รีวิวล่าสุดเกิน 1 ปีแล้ว ร้านอาจย้ายหรือปิดไปแล้ว เช็กก่อนไปนะ
                    </div>
                )}

                {stationLines.length > 0 && <NearbyStations key={place.id} lines={stationLines} />}

                {!current ? (
                    <div className="flex flex-col gap-4 pt-5">
                        <Skeleton className="h-4 w-2/5" />
                        <Skeleton className="h-24 w-full rounded-[20px]" />
                    </div>
                ) : detail ? (
                    <section className="mt-5">
                        <div className="flex items-baseline justify-between gap-3">
                            <h2 className="text-[17px] font-semibold">
                                โพสต์รีวิว{detail.posts.length > 1 ? ` (${detail.posts.length})` : ""}
                            </h2>
                            <a
                                href={`https://www.instagram.com/${encodeURIComponent(detail.source_username)}/`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[13px] font-semibold"
                                style={{ color: "var(--primary)" }}
                            >
                                @{detail.source_username}
                            </a>
                        </div>
                        <ul className="mt-2.5 flex flex-col gap-2.5">
                            {detail.posts.map((post) => (
                                <PostItem key={post.id} post={post} />
                            ))}
                        </ul>
                    </section>
                ) : (
                    <p className="py-6 text-center text-sm text-muted-foreground">โหลดโพสต์ของร้านนี้ไม่สำเร็จ</p>
                )}
            </div>
        </div>
    );
}

function PostItem({ post }: { post: FoodPost }) {
    const [expanded, setExpanded] = useState(false);
    return (
        <li className="rounded-[20px] bg-card p-3.5 shadow-[var(--shadow-card)]">
            <div className="text-[13px] text-muted-foreground tabular-nums">โพสต์เมื่อ {formatEventDate(post.posted_at)}</div>
            {post.caption && (
                <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    aria-expanded={expanded}
                    className="mt-1 block w-full text-left"
                >
                    <span
                        className={`text-[14px] leading-relaxed break-words whitespace-pre-line ${expanded ? "block" : "line-clamp-4"}`}
                    >
                        {post.caption}
                    </span>
                    <span className="text-[13px] font-semibold" style={{ color: "var(--primary)" }}>
                        {expanded ? "ย่อ" : "อ่านเพิ่ม"}
                    </span>
                </button>
            )}
            <a
                href={post.permalink}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex h-11 items-center justify-center gap-2 rounded-full text-[15px] font-semibold"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
            >
                <InstagramIcon className="size-5" /> ดูโพสต์บน Instagram
            </a>
        </li>
    );
}
