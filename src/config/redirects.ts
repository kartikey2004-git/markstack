export interface RedirectRule {
  source: string;
  destination: string;
  permanent: boolean;
}

// Site redirects, applied by next.config.ts.
// `source` is the old path, `destination` is the new path.
// Use permanent: true for moved pages (308/301), false for temporary moves (307/302).
export const REDIRECTS_CONFIG: RedirectRule[] = [];
