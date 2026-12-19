"use client";

import Link from "next/link";
import { EyetayeLogo } from "@/components/brand/eyetaye-logo";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AuthReelsPanel } from "@/components/auth/auth-reels-panel";

export default function BrandSignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/register/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setError(data?.error ?? "Registration failed.");
        setBusy(false);
        return;
      }
      router.replace("/onboarding/name");
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-base text-copy-primary">
      <AuthReelsPanel
        badge="For Brands & Agencies"
        title="Launch your"
        accent="Brand"
        description="Set up your workspace, fund campaigns in ETB, and pay only for platform-verified views."
        features={[
          "Set up your company profile",
          "Review creator submissions",
          "Approve content at scale",
        ]}
        footerText="Already have an account?"
        footerLinkLabel="Sign in"
        footerLinkHref="/sign-in"
        showLegal
      />

      {/* Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <Link href="/" className="mb-8 flex items-center lg:hidden">
          <EyetayeLogo showAmharic />
        </Link>

        <div className="ey-auth-card w-full max-w-[26rem] space-y-7 rounded-3xl border border-surface-border bg-surface p-7 shadow-sm sm:p-9">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-copy-primary">
              Create brand workspace
            </h2>
            <p className="mt-1 text-sm text-copy-secondary">
              Create your login first. Next, we&apos;ll ask for your name and company details.
            </p>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold text-copy-primary">
                Work email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                className="h-11 rounded-xl border-surface-border bg-base focus-visible:ring-brand placeholder:text-copy-muted"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-copy-primary">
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
                className="h-11 rounded-xl border-surface-border bg-base focus-visible:ring-brand placeholder:text-copy-muted"
              />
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
              {busy ? "Creating workspace…" : "Create brand account"}
            </Button>
          </form>

          <p className="text-center text-sm text-copy-secondary">
            Already have an account?{" "}
            <Link href="/sign-in" className="font-semibold text-brand hover:underline underline-offset-4">
              Sign in
            </Link>
          </p>

          <p className="border-t border-surface-border pt-4 text-center text-xs text-copy-muted">
            Joining as a creator?{" "}
            <Link href="/sign-up" className="font-semibold text-brand hover:underline underline-offset-4">
              Create creator account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
