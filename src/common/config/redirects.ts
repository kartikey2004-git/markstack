export interface RedirectRule {
  source: string;
  destination: string;
  permanent: boolean;
}

export const REDIRECTS_CONFIG: RedirectRule[] = [];
