"use client";

import Link from "next/link";
import { EyetaLogo } from "@/components/brand/eyetaye-logo";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { TelegramLoginButton } from "@/components/auth/telegram-login-button";
import { AuthReelsPanel } from "@/components/auth/auth-reels-panel";

export default function CreatorSignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setError(data?.error ?? "Registration failed.");
        setBusy(false);
        return;
      }
      router.replace("/onboarding/creator-profile");
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-base text-copy-primary">
      <AuthReelsPanel
        badge="Start earning in ETB"
        title="Join as a"
        accent="Creator"
        description="Discover live campaigns, post short-form clips in your own voice, and get paid on verified views."
        features={[
          "Browse live brand campaigns",
          "Submit clips & get approved",
          "Track verified ETB earnings",
        ]}
        footerText="Already have an account?"
        footerLinkLabel="Sign in"
        footerLinkHref="/sign-in"
        showLegal
      />

      {/* Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <Link href="/" className="mb-8 flex items-center lg:hidden">
          <EyetaLogo showAmharic />
        </Link>

        <div className="ey-auth-card w-full max-w-[26rem] space-y-7 rounded-3xl border border-surface-border bg-surface p-7 shadow-sm sm:p-9">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-copy-primary">
              Create creator account
            </h2>
            <p className="mt-1 text-sm text-copy-secondary">
              Join campaigns and submit approved content.
            </p>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold text-copy-primary">
                Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="h-11 rounded-xl border-surface-border bg-base focus-visible:ring-brand placeholder:text-copy-muted"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-copy-primary">
                Password
              </label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Min. 6 characters"
                  className="h-11 rounded-xl border-surface-border bg-base pr-11 focus-visible:ring-brand placeholder:text-copy-muted"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-copy-muted transition-colors hover:text-copy-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-error/20 bg-error/10 px-3.5 py-2.5 text-sm text-error">
                {error}
              </p>
            )}

            <Button
              className="mt-2 h-11 w-full rounded-full bg-brand font-bold text-on-brand transition-all hover:bg-brand-hover"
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
              <span className="bg-surface px-3">or continue with</span>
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
            <Link href="/sign-in" className="font-semibold text-brand hover:underline underline-offset-4">
              Sign in
            </Link>
          </p>

          <p className="border-t border-surface-border pt-4 text-center text-xs text-copy-muted">
            Registering a brand?{" "}
            <Link href="/sign-up/brand" className="font-semibold text-brand hover:underline underline-offset-4">
              Create brand account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
