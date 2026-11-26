import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Bottom-left is where the room list ends; keep the dev badge out of its way.
  devIndicators: { position: "bottom-right" },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
