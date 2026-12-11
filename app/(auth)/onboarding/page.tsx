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
        <CardDescription className="text-sm">
          Creators can add a display name or skip to Discover. Businesses complete an owner name and company profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <section className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => selectRole("BRAND")}
            className="flex flex-col items-start gap-3 rounded-xl border border-border bg-background p-5 text-left transition hover:border-primary hover:bg-accent/40 disabled:opacity-60"
          >
            <Building2 className="size-10 rounded-lg bg-primary/10 p-2.5 text-primary" aria-hidden="true" />
            <strong className="text-left font-semibold text-foreground">
              {loadingRole === "BRAND" ? "Starting setup..." : "I’m a Business"}
              <small className="mt-1 block text-sm font-normal text-muted-foreground">
                Add your company profile to launch brand campaigns.
              </small>
            </strong>
          </button>

          <button
            type="button"
            disabled={loadingRole !== null}
            onClick={() => selectRole("CREATOR")}
            className="flex flex-col items-start gap-3 rounded-xl border border-border bg-background p-5 text-left transition hover:border-primary hover:bg-accent/40 disabled:opacity-60"
          >
            <Clapperboard className="size-10 rounded-lg bg-primary/10 p-2.5 text-primary" aria-hidden="true" />
            <strong className="text-left font-semibold text-foreground">
              {loadingRole === "CREATOR" ? "Setting up your profile..." : "I’m a Creator"}
              <small className="mt-1 block text-sm font-normal text-muted-foreground">
                Add an optional display name, or skip straight to Discover.
              </small>
            </strong>
          </button>
        </section>
      </CardContent>
    </Card>
  );
}

