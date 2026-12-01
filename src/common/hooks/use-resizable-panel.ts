"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";

const CHANGE_EVENT = "markstack:panel-change";

interface Options {
  storageKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  /** Which edge the panel sits on. A right panel grows when dragged left. */
  side: "left" | "right";
  /** Dragging narrower than this collapses the panel. Defaults to minWidth - 48. */
  collapseBelow?: number;
  /** Ctrl + this arrow key toggles the panel (ignored while typing in a field). */
  toggleKey?: "ArrowLeft" | "ArrowRight";
  /** Only react to the shortcut when the viewport is at least this wide (the panel is visible). */
  minViewportWidth?: number;
}

interface Stored {
  width: number;
  collapsed: boolean;
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function readRaw(key: string) {
  return window.localStorage.getItem(key) ?? "";
}

function writeRaw(key: string, value: Stored) {
  window.localStorage.setItem(key, `${Math.round(value.width)}:${value.collapsed ? 1 : 0}`);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useResizablePanel({
  storageKey,
  defaultWidth,
  minWidth,
  maxWidth,
  side,
  collapseBelow = minWidth - 48,
  toggleKey,
  minViewportWidth = 0,
}: Options) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(storageKey),
    () => "",
  );
  const [isResizing, setIsResizing] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const snapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clamp = useCallback((value: number) => Math.min(maxWidth, Math.max(minWidth, value)), [maxWidth, minWidth]);

  const { width, collapsed } = useMemo<Stored>(() => {
    const [savedWidth, savedCollapsed] = raw.split(":");
    const parsed = Number(savedWidth);
    return {
      width: parsed > 0 ? clamp(parsed) : defaultWidth,
      collapsed: savedCollapsed === "1",
    };
  }, [raw, clamp, defaultWidth]);

  const save = useCallback((next: Stored) => writeRaw(storageKey, next), [storageKey]);

  const setCollapsed = useCallback((next: boolean) => save({ width, collapsed: next }), [save, width]);

  useEffect(() => {
    if (!toggleKey) return;

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== toggleKey || event.defaultPrevented) return;
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
      if (minViewportWidth && !window.matchMedia(`(min-width: ${minViewportWidth}px)`).matches) return;

      // Ctrl + arrow moves the cursor by word in text fields, so leave it alone there.
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;

      event.preventDefault();
      save({ width, collapsed: !collapsed });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleKey, minViewportWidth, save, width, collapsed]);

  const startResize = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      event.preventDefault();
      const direction = side === "left" ? 1 : -1;
      const startX = event.clientX;
      const startWidth = width;
      let lastCollapsed = collapsed;

      setIsResizing(true);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onMove = (move: globalThis.PointerEvent) => {
        const target = startWidth + direction * (move.clientX - startX);
        const nextCollapsed = target < collapseBelow;

        // Animate only the moment the panel snaps open or shut; plain drags follow the pointer 1:1.
        if (nextCollapsed !== lastCollapsed) {
          lastCollapsed = nextCollapsed;
          setIsSnapping(true);
          clearTimeout(snapTimer.current);
          snapTimer.current = setTimeout(() => setIsSnapping(false), 260);
        }

        if (nextCollapsed) {
          save({ width: startWidth, collapsed: true });
        } else {
          save({ width: clamp(target), collapsed: false });
        }
      };

      const onEnd = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        setIsResizing(false);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    },
    [side, width, collapsed, collapseBelow, save, clamp],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const grow = side === "left" ? "ArrowRight" : "ArrowLeft";
      const shrink = side === "left" ? "ArrowLeft" : "ArrowRight";
      if (event.key !== grow && event.key !== shrink) return;

      event.preventDefault();
      const target = width + (event.key === grow ? 16 : -16);
      if (target < collapseBelow) save({ width, collapsed: true });
      else save({ width: clamp(target), collapsed: false });
    },
    [side, width, collapseBelow, save, clamp],
  );

  const resetWidth = useCallback(() => save({ width: defaultWidth, collapsed: false }), [save, defaultWidth]);

  const handleProps = {
    role: "separator" as const,
    "aria-orientation": "vertical" as const,
    "aria-valuemin": minWidth,
    "aria-valuemax": maxWidth,
    "aria-valuenow": width,
    tabIndex: 0,
    onPointerDown: startResize,
    onKeyDown,
    onDoubleClick: resetWidth,
  };

  // True when width changes should animate: always, except while the pointer is dragging.
  const animate = !isResizing || isSnapping;

  return { width, collapsed, setCollapsed, isResizing, animate, handleProps };
}
