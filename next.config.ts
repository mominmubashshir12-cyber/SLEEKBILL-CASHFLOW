import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    output: process.env.NODE_ENV === "production" ? "export" : undefined,
    images: {
        unoptimized: true, // Required for static export
    },
};

export default nextConfig;