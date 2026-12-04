"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { TelegramLoginButton } from "@/components/auth/telegram-login-button";

// Render the sign-in form and read OAuth query-string errors via searchParams.
function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const displayError = error || searchParams.get("error") || "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.user) {
        setError(data?.error ?? "Sign-in failed.");
        setBusy(false);
        return;
      }
      if (data.user.twoFactorRequired) router.replace("/admin/2fa");
      else if (data.user.role === "ADMIN") router.replace("/admin");
      else if (data.user.role === "BRAND") router.replace("/brand");
      else router.replace("/discover");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-base text-copy-primary flex">
      {/* ── Left panel ── */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-surface border-r border-surface-border px-14 py-12">
        {/* Logo */}
        <div className="flex items-center gap-2.5">
          <span className="size-8 rounded-lg bg-brand flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" className="size-5 text-on-brand" stroke="currentColor" strokeWidth={2.2}>
              <path d="M5 3l14 9-14 9V3z" />
            </svg>
          </span>
          <span className="font-semibold text-lg tracking-tight">KlipET</span>
        </div>

        {/* Headline */}
        <div className="space-y-4">
          <h1 className="text-4xl font-bold leading-tight text-copy-primary">
            Sign in to<br />
            <span className="text-brand">KlipET</span>
          </h1>
          <p className="text-copy-secondary text-base max-w-xs">
            Connect creators with brands. Launch campaigns, submit content, and grow together.
          </p>
        </div>

        {/* Footer note */}
        <p className="text-xs text-copy-muted">
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className="text-brand hover:underline underline-offset-4 font-medium">
            Sign up
          </Link>
        </p>
      </div>

      {/* ── Right panel ── */}
      <div className="flex flex-1 flex-col justify-center items-center px-6 py-12">
        {/* Mobile logo */}
        <div className="flex lg:hidden items-center gap-2.5 mb-10">
          <span className="size-8 rounded-lg bg-brand flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" className="size-5 text-on-brand" stroke="currentColor" strokeWidth={2.2}>
              <path d="M5 3l14 9-14 9V3z" />
            </svg>
          </span>
          <span className="font-semibold text-lg tracking-tight">KlipET</span>
        </div>

        <div className="w-full max-w-sm space-y-8">
          <div>
            <h2 className="text-2xl font-bold text-copy-primary">Welcome back</h2>
            <p className="mt-1 text-sm text-copy-secondary">Enter your credentials to continue.</p>
          </div>

          <form className="space-y-5" onSubmit={submit}>
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-copy-primary">
                Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="h-11 bg-elevated border-surface-border focus-visible:ring-brand placeholder:text-copy-muted"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="password" className="text-sm font-medium text-copy-primary">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs font-medium text-brand hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••••"
                className="h-11 bg-elevated border-surface-border focus-visible:ring-brand placeholder:text-copy-muted"
              />
            </div>

            {displayError && (
              <p className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">
                {displayError}
              </p>
            )}

            <Button
              className="w-full h-11 bg-brand hover:bg-brand-hover text-on-brand font-semibold rounded-lg transition-colors"
              disabled={busy}
            >
              {busy ? "Signing in…" : "Continue with email"}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-surface-border" />
            </div>
            <div className="relative flex justify-center text-xs text-copy-muted">
              <span className="bg-base px-3">or continue with</span>
            </div>
          </div>

          {/* Google and Telegram social login options */}
          <div className="space-y-3">
            <GoogleLoginButton />
            <div className="flex justify-center">
              <TelegramLoginButton onError={setError} />
            </div>
          </div>

          {/* Account type links */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Link
              href="/sign-up"
              className="h-11 flex items-center justify-center rounded-lg border border-surface-border bg-elevated hover:bg-subtle text-sm font-medium text-copy-primary transition-colors"
            >
              Creator account
            </Link>
            <Link
              href="/sign-up/brand"
              className="h-11 flex items-center justify-center rounded-lg border border-surface-border bg-elevated hover:bg-subtle text-sm font-medium text-copy-primary transition-colors"
            >
              Brand account
            </Link>
          </div>

          <p className="text-center text-xs text-copy-muted lg:hidden">
            Don&apos;t have an account?{" "}
            <Link href="/sign-up" className="text-brand hover:underline underline-offset-4 font-medium">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

// Wrap sign-in content in Suspense for useSearchParams compatibility.
export default function SignInPage() {
  return (
    <Suspense>
      <SignInContent />
    </Suspense>
  );
}
