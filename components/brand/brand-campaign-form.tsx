// Interactive 3-step brand campaign studio with live creator-card preview and ETB settlement estimator.
"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  LoaderCircle,
  Save,
  Send,
} from "lucide-react";
import type { CampaignType, ModerationMode, SocialPlatform } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatEtb } from "@/lib/utils";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import {
  createEmptyBrandCampaignForm,
  type BrandCampaignFormInitial,
} from "@/lib/brand/campaign-form";

const CAMPAIGN_TYPES: { value: CampaignType; label: string; hint: string }[] = [
  { value: "CLIPPING", label: "Clipping", hint: "Short-form highlights from podcasts, streams, or interviews" },
  { value: "MUSIC", label: "Music", hint: "Soundtrack & song promotion across Reels, TikTok, and Shorts" },
  { value: "LOGO", label: "Logo", hint: "Creator edits featuring your brand watermark or visual placement" },
  { value: "UGC", label: "UGC", hint: "Original creator-filmed reviews, unboxings, or demos" },
];

const PLATFORMS: { value: SocialPlatform; label: string }[] = [
  { value: "TIKTOK", label: "TikTok" },
  { value: "INSTAGRAM", label: "Instagram Reels" },
  { value: "YOUTUBE", label: "YouTube Shorts" },
];

const STEPS = [
  { id: 0, title: "Brief & Format", subtitle: "Format, title & assets" },
  { id: 1, title: "Targeting & Rules", subtitle: "Platforms & moderation" },
  { id: 2, title: "Budget & Launch", subtitle: "ETB pricing & rights" },
] as const;

function parseNonNegativeEtb(raw: string, label: string): number {
  const trimmed = raw.trim();
  if (trimmed === "0" || trimmed === "0.0" || trimmed === "0.00") return 0;
  const parsed = parseEtbToSantim(trimmed);
  if (parsed === null) {
    throw new Error(`${label} must be a non-negative ETB amount (up to 2 decimal places).`);
  }
  return parsed;
}

function parsePositiveOptionalEtb(raw: string, label: string): number | null {
  if (!raw.trim()) return null;
  const parsed = parseEtbToSantim(raw);
  if (parsed === null) {
    throw new Error(`${label} must be a positive ETB amount (up to 2 decimal places).`);
  }
  return parsed;
}

function parsePositiveInt(raw: string, label: string): number {
  const num = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(num) || num <= 0 || String(num) !== raw.trim()) {
    throw new Error(`${label} must be a positive whole number.`);
  }
  return num;
}

function splitList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-semibold text-copy-primary">{label}</span>
      {hint ? <span className="block text-xs text-copy-muted">{hint}</span> : null}
      {children}
    </label>
  );
}

export function BrandCampaignForm({
  initial,
  mode,
  submitLabel = "Save & submit for review",
}: {
  initial?: BrandCampaignFormInitial;
  mode: "create" | "edit";
  submitLabel?: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState<BrandCampaignFormInitial>(
    () => initial ?? createEmptyBrandCampaignForm(),
  );
  const [mountTime] = useState(() => Date.now());
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [busyAction, setBusyAction] = useState<"draft" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function togglePlatform(platform: SocialPlatform) {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter((p) => p !== platform)
        : [...prev.platforms, platform],
    }));
  }

  function buildPayload() {
    const budgetSantim = parseEtbToSantim(form.budgetEtb);
    if (budgetSantim === null) {
      throw new Error("Total budget must be a positive ETB amount.");
    }

    const cpmSantim = parsePositiveOptionalEtb(form.cpmEtb, "CPM rate");
    const flatFeeSantim = form.flatFeeEtb.trim()
      ? parseNonNegativeEtb(form.flatFeeEtb, "Flat fee per post")
      : 0;

    if ((cpmSantim ?? 0) <= 0 && flatFeeSantim <= 0) {
      throw new Error("Set a positive CPM rate or flat fee per approved post.");
    }

    const minViews = parsePositiveInt(form.minViews, "Minimum views per post");
    const capPerPostSantim = parsePositiveOptionalEtb(form.capPerPostEtb, "Cap per post");
    const capPerCreatorSantim = parsePositiveOptionalEtb(
      form.capPerCreatorEtb,
      "Cap per creator",
    );

    const minEtSharePct = Number.parseInt(form.minEtSharePct.trim() || "0", 10);
    if (!Number.isFinite(minEtSharePct) || minEtSharePct < 0 || minEtSharePct > 100) {
      throw new Error("Minimum Ethiopia audience share must be between 0 and 100.");
    }

    const maxSubsPerDay = form.maxSubsPerDay.trim()
      ? parsePositiveInt(form.maxSubsPerDay, "Max submissions per day")
      : null;

    if (!form.endsAt) {
      throw new Error("Campaign end date is required.");
    }
    const endsAtDate = new Date(form.endsAt);
    if (Number.isNaN(endsAtDate.getTime()) || endsAtDate.getTime() <= Date.now()) {
      throw new Error("Campaign end date must be in the future.");
    }

    return {
      title: form.title.trim(),
      brief: form.brief.trim(),
      assetsUrl: form.assetsUrl.trim() || null,
      coverImageUrl: form.coverImageUrl.trim() || null,
      type: form.type,
      moderationMode: form.moderationMode,
      budgetSantim,
      cpmSantim,
      flatFeeSantim,
      minViews,
      capPerPostSantim,
      capPerCreatorSantim,
      minEtSharePct,
      maxSubsPerDay,
      categories: splitList(form.categories),
      languages: splitList(form.languages),
      platforms: form.platforms,
      endsAt: endsAtDate.toISOString(),
      rightsConfirmed: form.rightsConfirmed,
    };
  }

  async function saveCampaign(shouldSubmit: boolean) {
    setError(null);
    let payload: ReturnType<typeof buildPayload>;
    try {
      payload = buildPayload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check campaign fields.");
      return;
    }

    if (shouldSubmit && !payload.rightsConfirmed) {
      setError("Please confirm content rights and ownership before submitting for review.");
      setStep(2);
      return;
    }

    setBusyAction(shouldSubmit ? "submit" : "draft");
    try {
      const url =
        mode === "create"
          ? "/api/brand/campaigns"
          : `/api/brand/campaigns/${encodeURIComponent(form.id!)}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const saveRes = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const saveJson = (await saveRes.json()) as {
        error?: string;
        campaign?: { id: string };
      };
      if (!saveRes.ok || !saveJson.campaign) {
        throw new Error(saveJson.error || "Could not save campaign draft.");
      }

      const campaignId = saveJson.campaign.id;

      if (shouldSubmit) {
        const submitRes = await fetch(
          `/api/brand/campaigns/${encodeURIComponent(campaignId)}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rightsConfirmed: payload.rightsConfirmed }),
          },
        );
        const submitJson = (await submitRes.json()) as { error?: string };
        if (!submitRes.ok) {
          throw new Error(
            submitJson.error || "Draft saved, but submission for review failed.",
          );
        }
      }

      router.push(`/brand/campaigns/${campaignId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusyAction(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveCampaign(false);
  }

  const estimator = useMemo(() => {
    const budgetSantim = parseEtbToSantim(form.budgetEtb) ?? 0;
    const cpmSantim = parseEtbToSantim(form.cpmEtb) ?? 0;
    const flatSantim = parseEtbToSantim(form.flatFeeEtb) ?? 0;
    const maxCreatorPool = Math.floor((budgetSantim * 10) / 11);
    const maxPlatformFee = Math.max(0, budgetSantim - maxCreatorPool);
    const estViews =
      cpmSantim > 0 ? Math.floor((maxCreatorPool / cpmSantim) * 1000) : null;
    return {
      budgetSantim,
      cpmSantim,
      flatSantim,
      maxCreatorPool,
      maxPlatformFee,
      estViews,
    };
  }, [form.budgetEtb, form.cpmEtb, form.flatFeeEtb]);

  const readiness = [
    {
      label: "Title & creative brief",
      ready: form.title.trim().length >= 3 && form.brief.trim().length >= 10,
      targetStep: 0 as const,
    },
    {
      label: "Budget & payout rate",
      ready:
        estimator.budgetSantim > 0 &&
        (estimator.cpmSantim > 0 || estimator.flatSantim > 0),
      targetStep: 2 as const,
    },
    {
      label: "Future campaign end date",
      ready: Boolean(form.endsAt) && new Date(form.endsAt).getTime() > mountTime,
      targetStep: 2 as const,
    },
    {
      label: "Rights & ownership confirmed",
      ready: form.rightsConfirmed,
      targetStep: 2 as const,
    },
  ];

  const activePlatforms =
    form.platforms.length > 0
      ? form.platforms.map((p) => PLATFORMS.find((x) => x.value === p)?.label ?? p)
      : ["TikTok", "Instagram Reels", "YouTube Shorts"];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-sm font-medium text-state-error"
        >
          {error}
        </div>
      ) : null}

      <nav
        aria-label="Campaign builder steps"
        className="grid gap-2 rounded-2xl border border-surface-border bg-surface p-2 sm:grid-cols-3"
      >
        {STEPS.map((item) => {
          const active = step === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(item.id)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors",
                active
                  ? "bg-brand text-on-brand"
                  : "text-copy-secondary hover:bg-subtle hover:text-copy-primary",
              )}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold",
                  active ? "bg-base/20 text-on-brand" : "bg-subtle text-copy-primary",
                )}
              >
                {item.id + 1}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{item.title}</span>
                <span
                  className={cn(
                    "block truncate text-xs",
                    active ? "text-on-brand/80" : "text-copy-muted",
                  )}
                >
                  {item.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(19rem,0.9fr)] lg:items-start">
        <div className="rounded-2xl border border-surface-border bg-surface p-6">
          {step === 0 ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Campaign type &amp; brief</h2>
                <p className="mt-1 text-sm text-copy-secondary">
                  Choose the format creators will follow and provide clear creative instructions.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {CAMPAIGN_TYPES.map((option) => {
                  const selected = form.type === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, type: option.value }))}
                      className={cn(
                        "rounded-2xl border p-4 text-left transition-colors",
                        selected
                          ? "border-brand bg-brand-dim"
                          : "border-surface-border bg-base hover:bg-subtle",
                      )}
                    >
                      <p className="font-bold text-copy-primary">{option.label}</p>
                      <p className="mt-1 text-xs leading-5 text-copy-secondary">{option.hint}</p>
                    </button>
                  );
                })}
              </div>

              <Field label="Campaign title">
                <Input
                  required
                  minLength={3}
                  maxLength={120}
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Addis Coffee Podcast Clips — Season 2"
                  className="rounded-xl"
                />
              </Field>

              <Field
                label="Campaign brief & deliverables"
                hint="Include hooks, required captions, audio/logo placement, and what gets a clip rejected."
              >
                <Textarea
                  required
                  minLength={10}
                  maxLength={8000}
                  rows={5}
                  value={form.brief}
                  onChange={(e) => setForm((prev) => ({ ...prev, brief: e.target.value }))}
                  placeholder="Describe what creators should clip or film, required hashtags, and quality standards."
                  className="rounded-xl"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Brand assets URL"
                  hint="Google Drive, Dropbox, or direct link to raw clips, audio, or logos."
                >
                  <Input
                    type="url"
                    value={form.assetsUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, assetsUrl: e.target.value }))}
                    placeholder="https://drive.google.com/..."
                    className="rounded-xl"
                  />
                </Field>

                <Field
                  label="Cover image URL (optional)"
                  hint="HTTPS image URL displayed on the creator discovery feed."
                >
                  <Input
                    type="url"
                    value={form.coverImageUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))}
                    placeholder="https://..."
                    className="rounded-xl"
                  />
                </Field>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Targeting &amp; quality rules</h2>
                <p className="mt-1 text-sm text-copy-secondary">
                  Set eligible platforms, audience thresholds, and how clips are moderated.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-copy-primary">Eligible platforms</p>
                <p className="text-xs text-copy-muted">
                  Leave all unchecked to allow TikTok, Instagram Reels, and YouTube Shorts.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {PLATFORMS.map((platform) => {
                    const checked = form.platforms.includes(platform.value);
                    return (
                      <button
                        key={platform.value}
                        type="button"
                        onClick={() => togglePlatform(platform.value)}
                        className={cn(
                          "min-h-10 rounded-xl border px-3.5 text-sm font-semibold transition-colors",
                          checked
                            ? "border-brand bg-brand-dim text-brand"
                            : "border-surface-border bg-base text-copy-secondary hover:bg-subtle",
                        )}
                      >
                        {platform.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Content languages" hint="Comma-separated (e.g. Amharic, Afaan Oromo, English)">
                  <Input
                    value={form.languages}
                    onChange={(e) => setForm((prev) => ({ ...prev, languages: e.target.value }))}
                    placeholder="Amharic, English"
                    className="rounded-xl"
                  />
                </Field>

                <Field label="Categories / niches" hint="Comma-separated (e.g. Comedy, Music, Tech)">
                  <Input
                    value={form.categories}
                    onChange={(e) => setForm((prev) => ({ ...prev, categories: e.target.value }))}
                    placeholder="Entertainment, Lifestyle"
                    className="rounded-xl"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Minimum views per post">
                  <Input
                    required
                    inputMode="numeric"
                    value={form.minViews}
                    onChange={(e) => setForm((prev) => ({ ...prev, minViews: e.target.value }))}
                    placeholder="1000"
                    className="rounded-xl font-mono"
                  />
                </Field>

                <Field label="Min Ethiopia audience (%)" hint="0 to 100">
                  <Input
                    required
                    inputMode="numeric"
                    value={form.minEtSharePct}
                    onChange={(e) => setForm((prev) => ({ ...prev, minEtSharePct: e.target.value }))}
                    placeholder="0"
                    className="rounded-xl font-mono"
                  />
                </Field>

                <Field label="Max submissions / day">
                  <Input
                    inputMode="numeric"
                    value={form.maxSubsPerDay}
                    onChange={(e) => setForm((prev) => ({ ...prev, maxSubsPerDay: e.target.value }))}
                    placeholder="3"
                    className="rounded-xl font-mono"
                  />
                </Field>
              </div>

              <Field
                label="Clip moderation mode"
                hint="Manual review holds clips for admin approval. Auto-approve accepts clips that pass pre-flight checks immediately."
              >
                <select
                  value={form.moderationMode}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      moderationMode: e.target.value as ModerationMode,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-surface-border bg-base px-3 text-sm text-copy-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <option value="MANUAL">Manual review (recommended)</option>
                  <option value="AUTO">Auto-approve after pre-flight checks</option>
                </select>
              </Field>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">ETB budget, pricing &amp; rights</h2>
                <p className="mt-1 text-sm text-copy-secondary">
                  All amounts are in Ethiopian Birr (ETB). KlipET charges a 10% platform fee only on spent budget at settlement.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Total budget (ETB)">
                  <Input
                    required
                    inputMode="decimal"
                    value={form.budgetEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, budgetEtb: e.target.value }))}
                    placeholder="50000"
                    className="rounded-xl font-mono"
                  />
                </Field>

                <Field label="CPM rate (ETB / 1k views)" hint="Optional if flat fee set">
                  <Input
                    inputMode="decimal"
                    value={form.cpmEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, cpmEtb: e.target.value }))}
                    placeholder="120"
                    className="rounded-xl font-mono"
                  />
                </Field>

                <Field label="Flat fee / post (ETB)">
                  <Input
                    inputMode="decimal"
                    value={form.flatFeeEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, flatFeeEtb: e.target.value }))}
                    placeholder="0"
                    className="rounded-xl font-mono"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Cap per post (ETB, optional)">
                  <Input
                    inputMode="decimal"
                    value={form.capPerPostEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, capPerPostEtb: e.target.value }))}
                    placeholder="5000"
                    className="rounded-xl font-mono"
                  />
                </Field>

                <Field label="Cap per creator (ETB, optional)">
                  <Input
                    inputMode="decimal"
                    value={form.capPerCreatorEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, capPerCreatorEtb: e.target.value }))}
                    placeholder="15000"
                    className="rounded-xl font-mono"
                  />
                </Field>

                <Field label="Campaign end date">
                  <Input
                    required
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(e) => setForm((prev) => ({ ...prev, endsAt: e.target.value }))}
                    className="rounded-xl font-mono"
                  />
                </Field>
              </div>

              <div className="rounded-2xl border border-border-subtle bg-base p-4">
                <h3 className="text-sm font-bold text-copy-primary">Rights &amp; ownership attestation</h3>
                <label className="mt-2.5 flex items-start gap-3 text-xs leading-5 text-copy-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.rightsConfirmed}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, rightsConfirmed: e.target.checked }))
                    }
                    className="mt-0.5 size-4 rounded border-surface-border accent-brand"
                  />
                  <span>
                    I confirm that our brand owns or holds full commercial license rights to all media,
                    music, logos, and brand assets provided for this campaign, and authorizes KlipET
                    creators to edit and publish derivative clips on social platforms.
                  </span>
                </label>
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" className="min-h-10 rounded-xl">
                <Link href={mode === "edit" && form.id ? `/brand/campaigns/${form.id}` : "/brand/campaigns"}>
                  Cancel
                </Link>
              </Button>
              {step > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}
                  className="min-h-10 rounded-xl"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Back
                </Button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                variant="outline"
                disabled={busyAction !== null}
                className="min-h-10 rounded-xl"
              >
                {busyAction === "draft" ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                Save draft
              </Button>

              {step < 2 ? (
                <Button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2)}
                  className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover"
                >
                  Continue
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void saveCampaign(true)}
                  className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover"
                >
                  {busyAction === "submit" ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-4" aria-hidden="true" />
                  )}
                  {submitLabel}
                </Button>
              )}
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-copy-muted">Creator feed preview</span>
              <span className="rounded-full bg-brand-dim px-2.5 py-0.5 text-[11px] font-bold text-brand">
                {form.type}
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-copy-primary line-clamp-2">
                {form.title.trim() || "Your campaign title"}
              </h3>
              <p className="mt-1.5 text-xs leading-5 text-copy-secondary line-clamp-3">
                {form.brief.trim() ||
                  "Creators will see your creative brief, required hooks, and deliverables here."}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activePlatforms.map((label) => (
                <span
                  key={label}
                  className="rounded-lg border border-border-subtle bg-base px-2.5 py-1 text-[11px] font-medium text-copy-secondary"
                >
                  {label}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-border-subtle pt-3">
              <div>
                <p className="text-[11px] text-copy-muted">Payout rate</p>
                <p className="font-mono text-sm font-bold text-brand tabular-nums">
                  {estimator.cpmSantim > 0
                    ? `${formatEtb(estimator.cpmSantim)} / 1k`
                    : estimator.flatSantim > 0
                      ? `${formatEtb(estimator.flatSantim)} flat`
                      : "Set rate"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-copy-muted">Total budget</p>
                <p className="font-mono text-sm font-bold text-copy-primary tabular-nums">
                  {estimator.budgetSantim > 0 ? formatEtb(estimator.budgetSantim) : "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-surface-border bg-surface p-5 space-y-3">
            <h3 className="text-sm font-bold text-copy-primary">ETB Settlement Estimator</h3>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-copy-muted">Max creator payout pool</dt>
                <dd className="font-mono font-semibold tabular-nums text-copy-primary">
                  {formatEtb(estimator.maxCreatorPool)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-copy-muted">10% platform fee (on spend)</dt>
                <dd className="font-mono font-semibold tabular-nums text-copy-secondary">
                  {formatEtb(estimator.maxPlatformFee)}
                </dd>
              </div>
              {estimator.estViews !== null ? (
                <div className="flex items-center justify-between border-t border-border-subtle pt-2">
                  <dt className="text-copy-muted">Estimated payable views</dt>
                  <dd className="font-mono font-bold tabular-nums text-brand">
                    ~{estimator.estViews.toLocaleString("en-ET")}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="rounded-2xl border border-surface-border bg-surface p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-copy-primary">Launch readiness</h3>
            <ul className="space-y-2">
              {readiness.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => setStep(item.targetStep)}
                    className="flex w-full items-center gap-2 text-left text-xs hover:text-brand"
                  >
                    {item.ready ? (
                      <CheckCircle2 className="size-4 shrink-0 text-brand" aria-hidden="true" />
                    ) : (
                      <Circle className="size-4 shrink-0 text-copy-muted" aria-hidden="true" />
                    )}
                    <span className={item.ready ? "text-copy-primary font-medium" : "text-copy-muted"}>
                      {item.label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </form>
  );
}
