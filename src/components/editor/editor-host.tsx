"use client";

import { useFreshKey } from "@/hooks/use-fresh-key";
import { EditorWrapper } from "@/components/editor/editor-wrapper";

// Remounts the new-post editor when the user returns to /editor from /editor/<id>.
export function NewPostEditor({ userId }: { userId: string }) {
  const key = useFreshKey("/editor");
  return <EditorWrapper key={key} userId={userId} />;
}
