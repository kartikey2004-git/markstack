"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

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
