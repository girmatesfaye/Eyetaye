"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Clapperboard } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingRolePage() {
  const router = useRouter();
  const [loadingRole, setLoadingRole] = useState<"BRAND" | "CREATOR" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function selectRole(role: "BRAND" | "CREATOR") {
    setError(null);
    setLoadingRole(role);
    try {
      const response = await fetch("/api/onboarding/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await response.json()) as { error?: string; next?: string };
      if (!response.ok || !data.next) {
        setError(data.error ?? "Unable to save selection.");
        return;
      }
      router.push(data.next);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoadingRole(null);
    }
  }

  return (
    <Card className="w-full max-w-xl border-border/80 bg-card shadow-md">
      <CardHeader className="space-y-2 pb-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Welcome to Eyetaye</p>
        <CardTitle className="text-2xl font-bold tracking-tight sm:text-3xl">How do you want to use Eyetaye?</CardTitle>
        <CardDescription className="text-sm">Choose your workspace to finish setting up your account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => selectRole("BRAND")}
            className="flex flex-col items-start gap-3 rounded-xl border border-border bg-background p-5 text-left transition hover:border-primary hover:bg-accent/40 disabled:opacity-60"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">
                {loadingRole === "BRAND" ? "Setting up..." : "I’m a Business"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                For brands, labels, artists, and agencies launching campaigns.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => selectRole("CREATOR")}
            className="flex flex-col items-start gap-3 rounded-xl border border-border bg-background p-5 text-left transition hover:border-primary hover:bg-accent/40 disabled:opacity-60"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Clapperboard className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">
                {loadingRole === "CREATOR" ? "Setting up..." : "I’m a Creator"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                For clippers, editors, and creators earning from views.
              </p>
            </div>
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

