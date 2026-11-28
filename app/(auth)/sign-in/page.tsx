"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Sign-in failed.");
      setBusy(false);
      return;
    }
    if (data.user.twoFactorRequired) router.replace("/admin/2fa");
    else if (data.user.role === "BRAND") router.replace("/brand");
    else router.replace("/discover");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-base px-4 py-10 text-copy-primary">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Sign in to KlipET</CardTitle><CardDescription>Use your creator or brand account.</CardDescription></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <label className="grid gap-2 text-sm font-medium">Email<Input name="email" type="email" required autoComplete="email" /></label>
            <label className="grid gap-2 text-sm font-medium">Password<Input name="password" type="password" required autoComplete="current-password" /></label>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</Button>
          </form>
          <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm">
            <Link className="text-brand underline-offset-4 hover:underline" href="/sign-up">Create creator account</Link>
            <Link className="text-brand underline-offset-4 hover:underline" href="/sign-up/brand">Create brand account</Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
