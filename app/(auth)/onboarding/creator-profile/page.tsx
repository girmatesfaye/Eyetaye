"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function CreatorProfileSetupPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function finishSetup(includeName: boolean) {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/onboarding/creator-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          includeName
            ? { displayName, ...(username.trim() ? { username: username.trim().toLowerCase() } : {}) }
            : {},
        ),
      });
      const data = (await response.json()) as { error?: string; next?: string };
      if (!response.ok || !data.next) {
        setError(data.error ?? "Unable to save your profile.");
        return;
      }
      router.replace(data.next);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-xl border-border/80 bg-card shadow-sm">
      <CardHeader className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Optional profile step</p>
        <CardTitle className="text-2xl font-bold tracking-tight">Choose a display name</CardTitle>
        <CardDescription>
          Your name appears on your public creator portfolio and in brand creator lists. Leave it blank to use your connected account handle.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void finishSetup(true);
          }}
          className="space-y-4"
        >
          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <section className="space-y-2">
            <label htmlFor="displayName" className="text-sm font-medium">Display name (optional)</label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={80}
              autoComplete="nickname"
              placeholder="e.g. Hana Creates"
            />
          </section>

          <section className="space-y-2">
            <label htmlFor="username" className="text-sm font-medium">Portfolio username (optional)</label>
            <Input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value.replace(/^@+/, "").toLowerCase())}
              maxLength={20}
              placeholder="e.g. hana_creates"
            />
            <p className="text-xs text-muted-foreground">
              3–20 lowercase letters, numbers, or underscores. Used for your public /u/handle link.
            </p>
          </section>

          <Button type="submit" className="w-full" disabled={loading || displayName.trim().length > 80}>
            {loading ? "Saving profile..." : "Save and continue"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={loading}
            onClick={() => void finishSetup(false)}
          >
            Skip and go to Discover
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
