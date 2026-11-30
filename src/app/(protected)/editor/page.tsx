import { requireAuth } from "@/lib/auth-utils";
import { NewPostEditor } from "@/components/editor/editor-host";

export default async function EditorPage() {
  const user = await requireAuth("/editor");

  return <NewPostEditor userId={user.id} />;
}
