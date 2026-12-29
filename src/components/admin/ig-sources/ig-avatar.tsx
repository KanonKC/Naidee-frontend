import type { IgSource } from "@/lib/admin/ig-sources";
import { smallPostImage } from "@/lib/post-image";
import { cn } from "@/lib/utils";

/** The account's profile picture, or its first letter while there is none. */
export function IgAvatar({ source, className }: { source: IgSource; className?: string }) {
    const src = smallPostImage(source.profile_image_url ?? null, 256);
    return (
        <span aria-hidden className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted font-medium text-muted-foreground uppercase", className)}>
            {source.username.charAt(0)}
            {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={(event) => (event.currentTarget.style.display = "none")} />
            ) : null}
        </span>
    );
}
