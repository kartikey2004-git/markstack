export interface NavbarLink {
  label: string;
  href: string;
}

export interface NavbarConfig {
  // Section tabs in the top bar, left to right (like Mintlify's Documentation / API reference / Changelog).
  links: NavbarLink[];
  // Optional primary call-to-action button shown before the user menu.
  cta?: NavbarLink;
}

export const NAVBAR_CONFIG: NavbarConfig = {
  links: [
    { label: "Editor", href: "/editor" },
    { label: "Canvases", href: "/canvases" },
  ],
};
