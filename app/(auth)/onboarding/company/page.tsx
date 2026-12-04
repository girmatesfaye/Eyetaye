"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const INDUSTRIES = [
  "Music",
  "E-commerce",
  "Gaming",
  "Technology",
  "Entertainment",
  "Influencer",
  "Finance",
  "Lifestyle",
  "Education",
  "Fashion",
  "Food",
  "Travel",
  "Sports",
  "General",
  "Other",
];

const REFERRAL_SOURCES = [
  "Google search",
  "Instagram",
  "TikTok",
  "YouTube",
  "LinkedIn",
  "X (Twitter)",
  "A friend or colleague",
  "An event or conference",
  "Other",
];

export default function OnboardingCompanyPage() {
  const router = useRouter();
  const [isAgency, setIsAgency] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [referralSource, setReferralSource] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/onboarding/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isAgency,
          companyName,
          website,
          logoUrl,
          industry,
          referralSource,
          acceptedTerms,
        }),
      });
      const data = (await response.json()) as { error?: string; next?: string };
      if (!response.ok || !data.next) {
        setError(data.error ?? "Unable to save company details.");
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
    <Card className="w-full max-w-lg border-border/80 bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-2xl font-bold tracking-tight">Tell us about your company</CardTitle>
        <CardDescription>Complete your workspace setup to launch campaigns.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium">Are you a brand or an agency?</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsAgency(false)}
                className={`rounded-lg border p-3 text-left text-sm transition ${
                  !isAgency ? "border-primary bg-primary/10 font-medium" : "border-border bg-background"
                }`}
              >
                <p className="font-semibold">A brand</p>
                <p className="text-xs text-muted-foreground">Promote my own brand</p>
              </button>
              <button
                type="button"
                onClick={() => setIsAgency(true)}
                className={`rounded-lg border p-3 text-left text-sm transition ${
                  isAgency ? "border-primary bg-primary/10 font-medium" : "border-border bg-background"
                }`}
              >
                <p className="font-semibold">An agency</p>
                <p className="text-xs text-muted-foreground">Run campaigns for clients</p>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="companyName" className="text-sm font-medium">What’s your company called? *</label>
            <Input
              id="companyName"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme Records"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="website" className="text-sm font-medium">What’s your website? *</label>
            <Input
              id="website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="logoUrl" className="text-sm font-medium">Company logo URL (optional)</label>
            <Input
              id="logoUrl"
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="industry" className="text-sm font-medium">What industry are you in? *</label>
            <select
              id="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              required
            >
              {INDUSTRIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="referralSource" className="text-sm font-medium">How did you hear about KlipET? (optional)</label>
            <select
              id="referralSource"
              value={referralSource}
              onChange={(e) => setReferralSource(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Select an option</option>
              {REFERRAL_SOURCES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-input"
              required
            />
            <span>I agree to KlipET’s Terms of Service and Privacy Policy.</span>
          </label>

          <Button type="submit" className="w-full" disabled={loading || !acceptedTerms}>
            {loading ? "Creating workspace..." : "Finish setup"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

