import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    agentRules: false,
    output: "export",
    images: {
        unoptimized: true,
    },
    distDir: "../dist/web",
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
    },
    experimental: {
        agentUpgrade: false,
    },
};

export default nextConfig;
