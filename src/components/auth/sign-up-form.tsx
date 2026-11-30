"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { SignInButton } from "./google-sign-in-button";
import { PasswordInput } from "./password-input";
import { getSafeCallbackUrl } from "@/lib/safe-redirect";

export function SignUpForm({ onSwitchToSignIn }: { onSwitchToSignIn?: () => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [nameError, setNameError] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Checked here (not by the browser) so each message appears next to its own field.
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const nextNameError = trimmedName ? "" : "Enter your name.";
    const nextEmailError = !trimmedEmail
      ? "Enter your email address."
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
        ? "Enter a valid email address, like name@example.com."
        : "";
    const nextPasswordError =
      password.length < 8 ? "Password must be at least 8 characters." : "";
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    if (nextNameError || nextEmailError || nextPasswordError) {
      // Move focus to the first problem so keyboard and screen-reader users land on it.
      const firstInvalid = nextNameError ? "name" : nextEmailError ? "email" : "password";
      document.getElementById(`signup-${firstInvalid}`)?.focus();
      return;
    }

    setIsLoading(true);

    try {
      await authClient.signUp.email(
        {
          email: trimmedEmail,
          password,
          name: trimmedName,
        },
        {
          onRequest: () => {
            setIsLoading(true);
          },
          onSuccess: () => {
            router.push(callbackUrl);
            router.refresh();
          },
          onError: (ctx) => {
            setError(
              ctx.error.status === 422 || /exist/i.test(ctx.error.message ?? "")
                ? "An account with this email already exists. Try signing in instead."
                : ctx.error.message || "Sign up failed. Please try again.",
            );
          },
        },
      );
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-md rounded-xl border-border/80 bg-card/90 shadow-sm">
      <CardHeader className="space-y-1 pb-3">
        <CardTitle className="text-xl font-semibold tracking-tight">
          Create an account
        </CardTitle>
        <CardDescription>
          Enter your information to create your account
        </CardDescription>
      </CardHeader>
      <form onSubmit={signUp} noValidate>
        <CardContent className="space-y-4 pb-4">
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="signup-name">Name</Label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError("");
              }}
              placeholder="John Doe"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "signup-name-error" : undefined}
              required
              disabled={isLoading}
            />
            {nameError && (
              <p id="signup-name-error" className="text-xs text-destructive">
                {nameError}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError("");
              }}
              placeholder="john@example.com"
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? "signup-email-error" : undefined}
              required
              disabled={isLoading}
            />
            {emailError && (
              <p id="signup-email-error" className="text-xs text-destructive">
                {emailError}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-password">Password</Label>
            <PasswordInput
              id="signup-password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError("");
              }}
              placeholder="At least 8 characters"
              aria-describedby="password-hint"
              aria-invalid={passwordError ? true : undefined}
              required
              disabled={isLoading}
            />
            <p
              id="password-hint"
              className={passwordError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}
            >
              {passwordError || "Use at least 8 characters."}
            </p>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 pt-0">
          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sign Up
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>
          <SignInButton />
          {onSwitchToSignIn && (
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <button
                type="button"
                onClick={onSwitchToSignIn}
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                Sign in
              </button>
            </p>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}
