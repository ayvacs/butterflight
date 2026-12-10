import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    /* config options here */
    distDir: "../dist/web",
    cacheComponents: true,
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
