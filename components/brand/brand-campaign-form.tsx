"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoaderCircle, Save, Send } from "lucide-react";
import type { CampaignType, ModerationMode, SocialPlatform } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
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

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-sm font-medium text-state-error"
        >
          {error}
        </div>
      ) : null}

      <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold">Campaign type & brief</h2>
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
      </section>

      <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold">Targeting & moderation</h2>
          <p className="mt-1 text-sm text-copy-secondary">
            Set eligible social platforms, content languages, and how clip submissions are approved.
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
      </section>

      <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold">ETB budget, pricing & limits</h2>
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

          <Field label="CPM rate (ETB / 1,000 views)" hint="Optional if flat fee is set">
            <Input
              inputMode="decimal"
              value={form.cpmEtb}
              onChange={(e) => setForm((prev) => ({ ...prev, cpmEtb: e.target.value }))}
              placeholder="120"
              className="rounded-xl font-mono"
            />
          </Field>

          <Field label="Flat fee per approved post (ETB)">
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
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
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

          <Field label="Max submissions / day (optional)">
            <Input
              inputMode="numeric"
              value={form.maxSubsPerDay}
              onChange={(e) => setForm((prev) => ({ ...prev, maxSubsPerDay: e.target.value }))}
              placeholder="3"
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
      </section>

      <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-4">
        <h2 className="text-lg font-bold">Rights & ownership attestation</h2>
        <label className="flex items-start gap-3 text-sm leading-6 text-copy-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={form.rightsConfirmed}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, rightsConfirmed: e.target.checked }))
            }
            className="mt-1 size-4 rounded border-surface-border accent-brand"
          />
          <span>
            I confirm that our brand owns or holds full commercial license rights to all media,
            music, logos, and brand assets provided for this campaign, and authorizes KlipET
            creators to edit and publish derivative clips on social platforms.
          </span>
        </label>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-6">
        <Button asChild variant="outline" className="min-h-10 rounded-xl">
          <Link href={mode === "edit" && form.id ? `/brand/campaigns/${form.id}` : "/brand/campaigns"}>
            Cancel
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-3">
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
        </div>
      </div>
    </form>
  );
}

