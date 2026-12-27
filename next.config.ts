import type { NextConfig } from "next";
import { POST_IMAGE_BASE } from "./src/lib/post-image";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [new URL(`${POST_IMAGE_BASE}**`)],
    // A stored post image never changes, so keep the resized copy for 31 days.
    minimumCacheTTL: 2678400,
  },
};

export default nextConfig;
