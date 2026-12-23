import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // no Next.js badge in the corner while developing; errors still show
  devIndicators: false,
  turbopack: {
    // The monorepo root, so the app can import ../../packages/engine and a stray package-lock.json in a parent folder is ignored.
    root: path.join(process.cwd(), "..", ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
