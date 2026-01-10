import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // output: "export", // Commented out to allow API routes (server-side logic) to work in dev mode
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
