export interface BannerConfig {
  enabled: boolean;
  message: string;
  link?: {
    label: string;
    url: string;
  };
}

export const BANNER_CONFIG: BannerConfig = {
  enabled: false,
  message: "",
};
