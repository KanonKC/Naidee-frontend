/** Public folder of our own copies of post images. next.config.ts lets Vercel resize images from here only. */
export const POST_IMAGE_BASE = "https://neqwrlvxvpecdwufbslh.supabase.co/storage/v1/object/public/post-images/";

/**
 * A small copy of a post image, resized and cached by Vercel, so that map pins do not
 * use up the storage's monthly traffic. An image from anywhere else is returned as it is.
 * `width` is in device pixels and must be one of Next's imageSizes.
 */
export function smallPostImage(url: string | null, width: 96 | 256): string | null {
    if (!url?.startsWith(POST_IMAGE_BASE)) return url;
    return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}
