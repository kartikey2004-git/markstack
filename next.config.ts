import type { NextConfig } from "next";
import { REDIRECTS_CONFIG } from "./src/config/redirects";

const nextConfig: NextConfig = {
  // Lets a second dev server run side by side (NEXT_DIST_DIR=.next-test)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async redirects() {
    return REDIRECTS_CONFIG.map((rule) => ({
      source: rule.source,
      destination: rule.destination,
      permanent: rule.permanent,
    }));
  },
};

export default nextConfig;
