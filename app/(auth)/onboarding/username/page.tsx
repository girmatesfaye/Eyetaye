"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function OnboardingUsernamePage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const sanitized = username.toLowerCase().replace(/[^a-z0-9]/g, "");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/onboarding/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: sanitized }),
      });
      const data = (await response.json()) as { error?: string; next?: string };
      if (!response.ok || !data.next) {
        setError(data.error ?? "Unable to save username.");
        return;
      }
      router.push(data.next);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-border/80 bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-2xl font-bold tracking-tight">Choose your username</CardTitle>
        <CardDescription>
          Your username will be used for your profile URL:{" "}
          <span className="font-medium text-foreground">eyetaye.com/@{sanitized || "username"}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <label htmlFor="username" className="text-sm font-medium">Username</label>
            <Input
              id="username"
              value={sanitized}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))}
              placeholder="yourhandle"
              minLength={3}
              maxLength={24}
              required
            />
            <p className="text-xs text-muted-foreground">Only lowercase letters and numbers allowed (3–24 characters).</p>
          </div>

          <Button type="submit" className="w-full" disabled={loading || sanitized.length < 3}>
            {loading ? "Saving..." : "Continue"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

