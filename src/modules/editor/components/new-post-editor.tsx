"use client";

import { useFreshKey } from "@/common/hooks/use-fresh-key";
import { EditorWorkspace } from "@/modules/editor/components/editor-workspace";

export function NewPostEditor({ userId }: { userId: string }) {
  const key = useFreshKey("/editor");
  return <EditorWorkspace key={key} userId={userId} />;
}
