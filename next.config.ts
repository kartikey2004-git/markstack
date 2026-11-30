import type { NextConfig } from "next";
import { REDIRECTS_CONFIG } from "./src/common/config/redirects";

const nextConfig: NextConfig = {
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
