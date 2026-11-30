export interface SeoMetaTag {
  name: string;
  content: string;
}

export interface SeoOrganization {
  name: string;
  url: string;
  logo?: string;
  // Official profile URLs (X, LinkedIn, GitHub, ...).
  sameAs: string[];
}

export interface SeoConfig {
  siteName: string;
  siteDescription: string;
  // When false, search engines are asked not to index the site
  // (robots.txt disallows all and pages get noindex). The site stays public.
  indexable: boolean;
  // Extra <meta name="..." content="..."> tags added to every page.
  metaTags: SeoMetaTag[];
  // Organization entity emitted as JSON-LD structured data on every page.
  organization: SeoOrganization;
}

export const SEO_CONFIG: SeoConfig = {
  siteName: "MarkStack",
  siteDescription:
    "Creator workspace with visual canvases, blog publishing, and task planning",
  indexable: true,
  metaTags: [],
  organization: {
    name: "MarkStack",
    url: "http://localhost:3000",
    sameAs: [
      "https://github.com/kartikey2004-git/markstack",
      "https://x.com/kartikeybuilds",
    ],
  },
};
