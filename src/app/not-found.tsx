import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/common/components/empty-state";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        icon={FileQuestion}
        title="Page not found"
        description="The page you are looking for does not exist or may have moved."
        action={{ label: "Go to home", href: "/" }}
        className="ring-0"
      />
    </div>
  );
}
