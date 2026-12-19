"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Building2, ImagePlus, Link2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BrandOnboardingProgress } from "@/components/auth/brand-onboarding-progress";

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
  const [industry, setIndustry] = useState("");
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
    <Card className="w-full max-w-xl border-border/80 bg-card shadow-sm">
      <CardHeader className="space-y-4 pb-4">
        <BrandOnboardingProgress step={2} />
        <CardTitle className="text-2xl font-bold tracking-tight">Set up your company workspace</CardTitle>
        <CardDescription>
          Add the business details creators will see. This is separate from your personal name.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">What best describes your business?</legend>
            <section className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsAgency(false)}
                aria-pressed={!isAgency}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${!isAgency
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-background hover:border-border/80 hover:bg-muted/40"
                  }`}
              >
                <Building2
                  className={`mt-0.5 size-8 shrink-0 rounded-lg p-2 ${!isAgency ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  aria-hidden="true"
                />
                <strong className="text-left text-sm font-semibold">
                  A brand
                  <small className="block text-xs font-normal text-muted-foreground">Promote my own brand</small>
                </strong>
              </button>

              <button
                type="button"
                onClick={() => setIsAgency(true)}
                aria-pressed={isAgency}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${isAgency
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-background hover:border-border/80 hover:bg-muted/40"
                  }`}
              >
                <Briefcase
                  className={`mt-0.5 size-8 shrink-0 rounded-lg p-2 ${isAgency ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  aria-hidden="true"
                />
                <strong className="text-left text-sm font-semibold">
                  An agency
                  <small className="block text-xs font-normal text-muted-foreground">Run campaigns for clients</small>
                </strong>
              </button>
            </section>
          </fieldset>

          <section className="grid gap-4 sm:grid-cols-2">
            <section className="space-y-2">
              <label htmlFor="companyName" className="text-sm font-medium">
                Company or brand name <strong className="text-destructive" aria-label="required">*</strong>
              </label>
              <Input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme Records"
                required
              />
            </section>

            <section className="space-y-2">
              <label htmlFor="website" className="text-sm font-medium">
                Website <small className="text-xs font-normal text-muted-foreground">(optional)</small>
              </label>
              <Input
                id="website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
              />
            </section>
          </section>

          <section className="space-y-2.5">
            <header className="flex items-center justify-between">
              <p className="text-sm font-medium">
                Company logo <small className="text-xs font-normal text-muted-foreground">(optional)</small>
              </p>
              <nav aria-label="Logo source" className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLogoMode("upload");
                    if (logoUrl && !logoUrl.startsWith("data:")) {
                      setLogoUrl("");
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${logoMode === "upload"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogoMode("url");
                    if (logoUrl.startsWith("data:")) {
                      setLogoUrl("");
                      setLogoFileName(null);
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${logoMode === "url"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <Link2 className="h-3 w-3" />
                  URL
                </button>
              </nav>
            </header>

            {logoMode === "upload" ? (
              <section className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-3">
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
                    <section className="min-w-0 flex-1">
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
                    </section>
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
                    <small className="text-sm">Click to upload PNG, JPG, SVG, or WebP (max 2MB)</small>
                  </button>
                )}
              </section>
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
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <section className="space-y-2">
              <label htmlFor="industry" className="text-sm font-medium">
                Industry <strong className="text-destructive" aria-label="required">*</strong>
              </label>
              <Select
                value={industry || undefined}
                onValueChange={setIndustry}
                required
              >
                <SelectTrigger id="industry">
                  <SelectValue placeholder="Select an industry" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </section>

            <section className="space-y-2">
              <label htmlFor="referralSource" className="text-sm font-medium">
                How did you hear about us?{" "}
                <small className="text-xs font-normal text-muted-foreground">(optional)</small>
              </label>
              <Select
                value={referralSource || "__none__"}
                onValueChange={(value) =>
                  setReferralSource(value === "__none__" ? "" : value)
                }
              >
                <SelectTrigger id="referralSource">
                  <SelectValue placeholder="Select an option" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No preference / skip</SelectItem>
                  {REFERRAL_SOURCES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </section>
          </section>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 p-3 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              required
            />
            <small className="text-sm">
              I agree to Eyetaye’s{" "}
              <Link href="/terms" target="_blank" className="font-medium text-foreground underline underline-offset-4">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-foreground underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </small>
          </label>

          <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={loading || !acceptedTerms}>
            {loading ? "Creating workspace..." : "Finish setup"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
