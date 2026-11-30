export interface BrandingConfig {
  logoText: string;
  faviconPath: string;
  accentColor?: string;
}

export const BRANDING_CONFIG: BrandingConfig = {
  logoText: "Markstack",
  faviconPath: "/favicon.ico",
  accentColor: undefined,
};
