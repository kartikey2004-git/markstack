import { visit } from "unist-util-visit";
import type { Element, Root } from "hast";

const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const SAFE_DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]*$/i;

const URL_PROPERTIES: Record<string, string> = {
  a: "href",
  img: "src",
};

export function isSafeUrl(value: string, tag: "a" | "img"): boolean {
  const url = value.replace(/[\u0000- \u007f]/g, "");
  if (url === "") return true;
  if (tag === "img" && SAFE_DATA_IMAGE.test(value.trim())) return true;

  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  if (!scheme) return true;
  return SAFE_LINK_PROTOCOLS.has(`${scheme[1].toLowerCase()}:`);
}

export function rehypeSafeUrls() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      const property = URL_PROPERTIES[node.tagName];
      if (!property || !node.properties) return;
      const value = node.properties[property];
      if (typeof value === "string" && !isSafeUrl(value, node.tagName as "a" | "img")) {
        delete node.properties[property];
      }
    });
  };
}
