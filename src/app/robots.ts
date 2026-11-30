import type { MetadataRoute } from "next";
import { SEO_CONFIG } from "@/common/config/seo";

export default function robots(): MetadataRoute.Robots {
  if (!SEO_CONFIG.indexable) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/editor", "/canvas", "/canvases", "/invite/"],
    },
  };
}
