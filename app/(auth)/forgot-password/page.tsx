"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setDevResetUrl("");

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Unable to request password reset.");
        setBusy(false);
        return;
      }

      setSubmitted(true);
      if (typeof data?.resetUrl === "string") {
        setDevResetUrl(data.resetUrl);
      }
      setBusy(false);
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-6 py-12">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-surface-border bg-surface p-6 sm:p-8">
        <div>
          <h1 className="text-2xl font-bold text-copy-primary">Reset password</h1>
          <p className="mt-1 text-sm text-copy-secondary">
            Enter your account email and we will send you a password reset link.
          </p>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <p className="rounded-lg border border-brand/30 bg-brand/10 px-3 py-2.5 text-sm text-copy-primary">
              If an account exists for that email, a reset link has been sent. Check your inbox and spam folder.
            </p>
            {devResetUrl && (
              <p className="break-all rounded-lg border border-surface-border bg-elevated px-3 py-2 text-xs text-copy-secondary">
                Dev reset link:{" "}
                <Link href={devResetUrl} className="font-semibold text-brand underline">
                  {devResetUrl}
                </Link>
              </p>
            )}
            <Link
              href="/sign-in"
              className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-surface-border bg-elevated text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={submit}>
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
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="h-11 border-surface-border bg-elevated placeholder:text-copy-muted focus-visible:ring-brand"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-error/20 bg-error/10 px-3 py-2 text-sm text-error">
                {error}
              </p>
            )}

            <Button
              className="h-11 w-full rounded-lg bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover"
              disabled={busy}
            >
              {busy ? "Sending link…" : "Send reset link"}
            </Button>

            <p className="text-center text-sm text-copy-secondary">
              Remembered it?{" "}
              <Link href="/sign-in" className="font-semibold text-brand hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

