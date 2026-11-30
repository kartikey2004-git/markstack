import { requireAuth } from "@/modules/auth/session";
import { NewPostEditor } from "@/modules/editor/components/new-post-editor";

export default async function EditorPage() {
  const user = await requireAuth("/editor");

  return <NewPostEditor userId={user.id} />;
}
