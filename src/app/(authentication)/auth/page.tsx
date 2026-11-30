import { AuthTabs } from "@/components/auth/auth-tabs";
import { getSafeCallbackUrl } from "@/lib/safe-redirect";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-utils";
import { AppContainer } from "@/components/layout/app-container";

// Human-readable name of the protected page the visitor was trying to open.
const DESTINATION_LABELS: Array<{ prefix: string; label: string }> = [
  { prefix: "/editor", label: "Editor" },
  { prefix: "/canvases", label: "Canvases" },
  { prefix: "/canvas", label: "Canvas" },
];

function getDestinationLabel(path: string) {
  return (
    DESTINATION_LABELS.find(
      ({ prefix }) => path === prefix || path.startsWith(`${prefix}/`),
    )?.label ?? null
  );
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; callbackUrl?: string }>;
}) {
  const session = await getSession();
  const { tab, callbackUrl } = await searchParams;

  const safeCallbackUrl = getSafeCallbackUrl(callbackUrl);
  // Only mention a destination when one was actually requested (e.g. via a protected link).
  const destinationLabel = callbackUrl ? getDestinationLabel(safeCallbackUrl) : null;

  // Redirect authenticated users to their callback destination.
  if (session?.user) {
    redirect(safeCallbackUrl);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background py-10 sm:py-14">
      <AppContainer className="flex w-full max-w-md justify-center">
        <AuthTabs
          initialTab={tab === "signup" ? "signup" : "signin"}
          destinationLabel={destinationLabel}
        />
      </AppContainer>
    </div>
  );
}
