"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Pages like /editor and /canvases create their item in the background and swap the URL to
 * /editor/<id> with history.replaceState, so the same page instance stays mounted. If the
 * user then clicks the sidebar link back to /editor to start something new, Next sees the
 * same route and keeps that instance, still showing the old item.
 *
 * Returns a key that changes when the URL goes from `${childPrefix}<something>` (default
 * `${basePath}/...`) back to `basePath`. Pass it as `key` to the page content so it remounts empty.
 */
export function useFreshKey(basePath: string, childPrefix: string = `${basePath}/`): number {
  const pathname = usePathname();
  const previous = useRef(pathname);
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (previous.current !== pathname) {
      if (pathname === basePath && previous.current.startsWith(childPrefix)) {
        setKey((value) => value + 1);
      }
      previous.current = pathname;
    }
  }, [pathname, basePath, childPrefix]);

  return key;
}
