"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function BrandSignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/register/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password"), workspaceName: form.get("workspaceName") }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Registration failed.");
      setBusy(false);
      return;
    }
    router.replace("/brand");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-base px-4 py-10 text-copy-primary">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Create brand workspace</CardTitle><CardDescription>Register a brand account and workspace owner.</CardDescription></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <label className="grid gap-2 text-sm font-medium">Workspace name<Input name="workspaceName" required minLength={2} maxLength={100} /></label>
            <label className="grid gap-2 text-sm font-medium">Email<Input name="email" type="email" required autoComplete="email" /></label>
            <label className="grid gap-2 text-sm font-medium">Password<Input name="password" type="password" minLength={10} required autoComplete="new-password" /></label>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" disabled={busy}>{busy ? "Creating workspace..." : "Create brand account"}</Button>
          </form>
          <p className="mt-5 text-center text-sm">Already have an account? <Link className="text-brand underline-offset-4 hover:underline" href="/sign-in">Sign in</Link></p>
        </CardContent>
      </Card>
    </main>
  );
}
