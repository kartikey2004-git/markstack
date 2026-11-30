"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { BlogDraft } from "@/modules/blogs/types";

const DRAFT_KEY = "blog-draft";

let latched: string | null | undefined;

function subscribe() {
  return () => {};
}

function getSnapshot(): string | null {
  if (latched === undefined) {
    try {
      latched = localStorage.getItem(DRAFT_KEY);
    } catch {
      latched = null;
    }
  }
  return latched;
}

function getServerSnapshot(): string | null {
  return null;
}

export function useStoredDraft(userId: string | undefined, enabled: boolean): BlogDraft | null {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    return () => {
      latched = undefined;
    };
  }, []);

  return useMemo(() => {
    if (!enabled || !raw) return null;
    try {
      const draft = JSON.parse(raw) as BlogDraft;
      return draft.userId && draft.userId === userId ? draft : null;
    } catch {
      return null;
    }
  }, [raw, userId, enabled]);
}
