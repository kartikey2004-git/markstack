export interface BrandingConfig {
  // Text shown as the logo in the public navbar.
  logoText: string;
  // Path to the favicon, relative to /public (or a full URL).
  faviconPath: string;
  // Optional accent color (any CSS color). Overrides the primary color used by
  // buttons and highlights. Leave undefined to keep the default theme.
  accentColor?: string;
}

export const BRANDING_CONFIG: BrandingConfig = {
  logoText: "Markstack",
  faviconPath: "/favicon.ico",
  accentColor: undefined,
};
