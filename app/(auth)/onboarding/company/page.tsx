"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Building2, ImagePlus, Link2, Upload, X } from "lucide-react";
import { toast } from "sonner";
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

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2MB

export default function OnboardingCompanyPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isAgency, setIsAgency] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [logoMode, setLogoMode] = useState<"upload" | "url">("upload");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoFileName, setLogoFileName] = useState<string | null>(null);
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [referralSource, setReferralSource] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleLogoFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (PNG, JPG, SVG, or WebP).");
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setError("Logo image must be smaller than 2MB.");
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoUrl(reader.result);
        setLogoFileName(file.name);
      }
    };
    reader.onerror = () => {
      const message = "Could not read the selected image file.";
      setError(message);
      toast.error(message);
    };
    reader.readAsDataURL(file);
  }

  function clearLogo() {
    setLogoUrl("");
    setLogoFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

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
        const message = data.error ?? "Unable to save company details.";
        setError(message);
        toast.error(message);
        return;
      }
      toast.success("Company details saved! Redirecting to your workspace...");
      router.push(data.next);
      router.refresh();
    } catch {
      const message = "Network error. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-xl border-border/80 bg-card/95 shadow-lg backdrop-blur-sm">
      <CardHeader className="space-y-2 pb-4">
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          Workspace Setup
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight">Tell us about your company</CardTitle>
        <CardDescription>
          Complete your workspace profile to start launching creator campaigns.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium">Are you a brand or an agency?</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsAgency(false)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  !isAgency
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-background hover:border-border/80 hover:bg-muted/40"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    !isAgency ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">A brand</p>
                  <p className="text-xs text-muted-foreground">Promote my own brand</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsAgency(true)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  isAgency
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-background hover:border-border/80 hover:bg-muted/40"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isAgency ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Briefcase className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">An agency</p>
                  <p className="text-xs text-muted-foreground">Run campaigns for clients</p>
                </div>
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="companyName" className="text-sm font-medium">
                Company name <span className="text-destructive">*</span>
              </label>
              <Input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme Records"
                required
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="website" className="text-sm font-medium">
                Website <span className="text-xs font-normal text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">
                Company logo <span className="text-xs font-normal text-muted-foreground">(optional)</span>
              </label>
              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setLogoMode("upload")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    logoMode === "upload"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setLogoMode("url")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    logoMode === "url"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Link2 className="h-3 w-3" />
                  URL
                </button>
              </div>
            </div>

            {logoMode === "upload" ? (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                {logoUrl ? (
                  <>
                    <img
                      src={logoUrl}
                      alt="Company logo preview"
                      className="h-12 w-12 shrink-0 rounded-lg border border-border bg-background object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {logoFileName ?? "Uploaded logo"}
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs text-primary hover:underline"
                      >
                        Replace image
                      </button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={clearLogo}
                      aria-label="Remove logo"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2.5 py-2 text-sm text-muted-foreground transition hover:text-foreground"
                  >
                    <ImagePlus className="h-5 w-5 text-primary/80" />
                    <span>Click to upload PNG, JPG, SVG, or WebP (max 2MB)</span>
                  </button>
                )}
              </div>
            ) : (
              <Input
                id="logoUrl"
                type="url"
                value={logoUrl.startsWith("data:") ? "" : logoUrl}
                onChange={(e) => {
                  setLogoFileName(null);
                  setLogoUrl(e.target.value);
                }}
                placeholder="https://example.com/logo.png"
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="industry" className="text-sm font-medium">
                Industry <span className="text-destructive">*</span>
              </label>
              <select
                id="industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
              <label htmlFor="referralSource" className="text-sm font-medium">
                How did you hear about us?{" "}
                <span className="text-xs font-normal text-muted-foreground">(optional)</span>
              </label>
              <select
                id="referralSource"
                value={referralSource}
                onChange={(e) => setReferralSource(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Select an option</option>
                {REFERRAL_SOURCES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 p-3 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              required
            />
            <span>I agree to EYETAYE’s Terms of Service and Privacy Policy.</span>
          </label>

          <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={loading || !acceptedTerms}>
            {loading ? "Creating workspace..." : "Finish setup"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
