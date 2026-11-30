"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SignInForm } from "@/components/auth/sign-in-form";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type AuthTab = "signin" | "signup";

interface AuthTabsProps {
  initialTab: AuthTab;
  // Human-readable name of the page the visitor was trying to open, if any.
  destinationLabel: string | null;
}

export function AuthTabs({ initialTab, destinationLabel }: AuthTabsProps) {
  const [tab, setTab] = useState<AuthTab>(initialTab);

  const heading = tab === "signup" ? "Create your account" : "Welcome back";
  const subheading = destinationLabel
    ? tab === "signup"
      ? `Create a free account to open ${destinationLabel}.`
      : `Sign in to open ${destinationLabel}.`
    : tab === "signup"
      ? "Start writing, sketching and publishing in one place."
      : "Sign in to pick up where you left off.";

  return (
    <div className="w-full max-w-md space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to home
      </Link>
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {heading}
        </h1>
        <p className="text-sm text-muted-foreground">{subheading}</p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as AuthTab)}
        className="w-full"
      >
        <TabsList className="grid h-10 w-full grid-cols-2 rounded-lg border bg-card p-1">
          <TabsTrigger value="signin">Sign In</TabsTrigger>
          <TabsTrigger value="signup">Sign Up</TabsTrigger>
        </TabsList>

        <TabsContent value="signin" className="mt-6">
          <SignInForm onSwitchToSignUp={() => setTab("signup")} />
        </TabsContent>

        <TabsContent value="signup" className="mt-6">
          <SignUpForm onSwitchToSignIn={() => setTab("signin")} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
