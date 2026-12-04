"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { TelegramLoginButton } from "@/components/auth/telegram-login-button";

export default function CreatorSignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Registration failed.");
      setBusy(false);
      return;
    }
    router.replace("/discover");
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
            Join as a<br />
            <span className="text-brand">Creator</span>
          </h1>
          <p className="text-copy-secondary text-base max-w-xs">
            Discover campaigns, submit your content, and get paid for your creativity.
          </p>

          {/* Feature pills */}
          <ul className="space-y-2.5 pt-2">
            {[
              "Browse brand campaigns",
              "Submit clips & get approved",
              "Track your earnings",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-sm text-copy-secondary">
                <span className="size-5 rounded-full bg-brand-soft flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" fill="none" className="size-3 text-brand" stroke="currentColor" strokeWidth={3}>
                    <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Footer note */}
        <div className="space-y-2 text-xs text-copy-muted">
          <p>
            Already have an account?{" "}
            <Link href="/sign-in" className="text-brand hover:underline underline-offset-4 font-medium">
              Sign in
            </Link>
          </p>
          <p>
            By signing up, you agree to our{" "}
            <Link href="/terms" className="text-brand hover:underline underline-offset-4 font-medium">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-brand hover:underline underline-offset-4 font-medium">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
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
            <h2 className="text-2xl font-bold text-copy-primary">Create creator account</h2>
            <p className="mt-1 text-sm text-copy-secondary">Join campaigns and submit approved content.</p>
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
              <label htmlFor="password" className="text-sm font-medium text-copy-primary">
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                placeholder="Min. 10 characters"
                className="h-11 bg-elevated border-surface-border focus-visible:ring-brand placeholder:text-copy-muted"
              />
            </div>

            {error && (
              <p className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <Button
              className="w-full h-11 bg-brand hover:bg-brand-hover text-on-brand font-semibold rounded-lg transition-colors"
              disabled={busy}
            >
              {busy ? "Creating account…" : "Create creator account"}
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

          {/* Google and Telegram social sign-up options */}
          <div className="space-y-3">
            <GoogleLoginButton />
            <div className="flex justify-center">
              <TelegramLoginButton onError={setError} />
            </div>
          </div>

          <p className="text-center text-sm text-copy-secondary">
            Already have an account?{" "}
            <Link href="/sign-in" className="text-brand hover:underline underline-offset-4 font-medium">
              Sign in
            </Link>
          </p>

          <p className="text-center text-xs text-copy-muted border-t border-surface-border pt-5">
            Registering a brand?{" "}
            <Link href="/sign-up/brand" className="text-brand hover:underline underline-offset-4 font-medium">
              Create brand account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
