import type { ReactNode } from "react";

// Sign-in and sign-up page: no top bar, just the form centered on the page.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <main className="relative">{children}</main>
    </div>
  );
}
