import {
  LayoutGrid,
  PenLine,
  type LucideIcon,
} from "lucide-react";

export interface NavLink {
  title: string;
  url: string;
  icon: LucideIcon;
}

export interface NavGroup {
  title: string;
  items: NavLink[];
}

export const NAVIGATION_CONFIG: NavGroup[] = [
  {
    title: "Workspace",
    items: [
      { title: "Editor", url: "/editor", icon: PenLine },
      { title: "Canvases", url: "/canvases", icon: LayoutGrid },
    ],
  },
];
