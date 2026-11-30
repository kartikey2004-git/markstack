export interface SeoMetaTag {
  name: string;
  content: string;
}

export interface SeoOrganization {
  name: string;
  url: string;
  logo?: string;
  sameAs: string[];
}

export interface SeoConfig {
  siteName: string;
  siteDescription: string;
  indexable: boolean;
  metaTags: SeoMetaTag[];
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
