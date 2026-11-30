export interface BannerConfig {
  enabled: boolean;
  message: string;
  link?: {
    label: string;
    url: string;
  };
}

// Site-wide announcement bar shown above the navbar on public pages.
// Set `enabled` to true and edit `message` to announce something.
export const BANNER_CONFIG: BannerConfig = {
  enabled: false,
  message: "",
};
