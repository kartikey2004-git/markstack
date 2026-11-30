export interface NavbarLink {
  label: string;
  href: string;
}

export interface NavbarConfig {
  links: NavbarLink[];
  cta?: NavbarLink;
}

export const NAVBAR_CONFIG: NavbarConfig = {
  links: [
    { label: "Editor", href: "/editor" },
    { label: "Canvases", href: "/canvases" },
  ],
};
