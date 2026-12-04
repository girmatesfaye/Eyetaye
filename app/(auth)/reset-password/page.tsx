"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("Reset token is missing. Please request a new reset link.");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Unable to reset password.");
        setBusy(false);
        return;
      }
      setDone(true);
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
          <h1 className="text-2xl font-bold text-copy-primary">Set a new password</h1>
          <p className="mt-1 text-sm text-copy-secondary">
            Choose a strong password of at least 10 characters.
          </p>
        </div>

        {done ? (
          <div className="space-y-4">
            <p className="rounded-lg border border-brand/30 bg-brand/10 px-3 py-2.5 text-sm text-copy-primary">
              Your password has been updated. You can now sign in with your new password.
            </p>
            <Link
              href="/sign-in"
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-brand text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
            >
              Continue to sign in
            </Link>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-medium text-copy-primary">
                New password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Min. 10 characters"
                className="h-11 border-surface-border bg-elevated placeholder:text-copy-muted focus-visible:ring-brand"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirmPassword" className="text-sm font-medium text-copy-primary">
                Confirm new password
              </label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Repeat new password"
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
              {busy ? "Updating password…" : "Update password"}
            </Button>

            <p className="text-center text-sm text-copy-secondary">
              Need a new link?{" "}
              <Link href="/forgot-password" className="font-semibold text-brand hover:underline">
                Request reset
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-base" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

