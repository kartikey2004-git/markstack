import { redirect } from "next/navigation";

// New canvases start on /canvases, the same way new posts start on /editor.
export default function NewCanvasPage() {
  redirect("/canvases");
}
