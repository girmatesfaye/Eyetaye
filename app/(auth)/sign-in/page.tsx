"use client";

import Link from "next/link";
import { EyetaLogo } from "@/components/brand/eyetaye-logo";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { TelegramLoginButton } from "@/components/auth/telegram-login-button";
import { AuthReelsPanel } from "@/components/auth/auth-reels-panel";

// Render the sign-in form and read OAuth query-string errors via searchParams.
function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
      const rawNext = searchParams.get("next");
      const safeNext =
        rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
          ? rawNext
          : null;
      if (data.user.twoFactorRequired) router.replace("/admin/2fa");
      else if (data.user.role === "ADMIN") router.replace(safeNext ?? "/admin");
      else if (data.user.role === "BRAND") router.replace(data.user.brandSetupDestination ?? safeNext ?? "/brand");
      else router.replace(data.user.creatorSetupDestination ?? safeNext ?? "/discover");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-base text-copy-primary">
      <AuthReelsPanel
        badge="Ethiopia's Creator Marketplace"
        title="Sign in to"
        accent="eyeta"
        description="Pick up where you left off—track verified views, review clips, and manage ETB earnings."
        features={[
          "Monitor live campaign performance",
          "Submit clips & track approvals",
          "View settled ETB payouts",
        ]}
        footerText="Don't have an account?"
        footerLinkLabel="Sign up"
        footerLinkHref="/sign-up"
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
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-copy-secondary">
              Enter your credentials to continue.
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
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="password" className="text-xs font-semibold text-copy-primary">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs font-semibold text-brand hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••"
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

            {displayError && (
              <p className="rounded-xl border border-error/20 bg-error/10 px-3.5 py-2.5 text-sm text-error">
                {displayError}
              </p>
            )}

            <Button
              className="mt-2 h-11 w-full rounded-full bg-brand font-bold text-on-brand transition-all hover:bg-brand-hover"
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
              <span className="bg-surface px-3">or continue with</span>
            </div>
          </div>

          {/* Google and Telegram social login options */}
          <div className="space-y-3">
            <GoogleLoginButton />
            <div className="flex justify-center">
              <TelegramLoginButton onError={setError} />
            </div>
          </div>

          <p className="pt-1 text-center text-sm text-copy-secondary">
            New to eyeta?{" "}
            <Link href="/sign-up" className="font-semibold text-brand hover:underline">
              Create an account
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
