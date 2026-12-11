// Interactive 3-step brand campaign studio with visual format cards, quick presets, live Discover-card preview, and ETB settlement estimator.
"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eye,
  ImageIcon,
  Link2,
  LoaderCircle,
  Music2,
  Plus,
  Save,
  Scissors,
  Send,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
  Video,
  X,
  Zap,
} from "lucide-react";
import type { CampaignType, ModerationMode, SocialPlatform } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatEtb } from "@/lib/utils";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import { CONTENT_LANGUAGES, CREATOR_CATEGORIES } from "@/lib/profile/options";
import {
  createEmptyBrandCampaignForm,
  type BrandCampaignFormInitial,
} from "@/lib/brand/campaign-form";
import {
  isValidHttpsUrl,
  MAX_CAMPAIGN_REFERENCES,
  MAX_REFERENCE_LABEL_LENGTH,
  MAX_REFERENCE_URL_LENGTH,
} from "@/lib/campaigns/references";

const CAMPAIGN_TYPES: {
  value: CampaignType;
  label: string;
  tagline: string;
  icon: typeof Scissors;
}[] = [
    { value: "CLIPPING", label: "Clipping", tagline: "Podcast, stream & interview highlights", icon: Scissors },
    { value: "MUSIC", label: "Music", tagline: "Track & sound promotion in shorts", icon: Music2 },
    { value: "LOGO", label: "Logo", tagline: "Edits featuring your brand watermark", icon: Stamp },
    { value: "UGC", label: "UGC", tagline: "Creator-filmed demos & reviews", icon: Video },
  ];

const BRIEF_TEMPLATES: { label: string; text: string }[] = [
  {
    label: "Podcast highlight",
    text: "Clip the strongest 20–45s moment with bold hook text in the first 2 seconds, clean auto-captions, and our channel tag in the description.",
  },
  {
    label: "Music promo",
    text: "Use the official sound from the asset link, sync cuts to the beat drop, and keep the track audible for at least 15 seconds.",
  },
  {
    label: "Product UGC",
    text: "Film a natural 15–30s vertical video showing the product in use, highlight one clear benefit, and avoid competitor logos.",
  },
];

const PLATFORMS: { value: SocialPlatform; label: string; short: string }[] = [
  { value: "TIKTOK", label: "TikTok", short: "TT" },
  { value: "INSTAGRAM", label: "Instagram Reels", short: "IG" },
  { value: "YOUTUBE", label: "YouTube Shorts", short: "YT" },
];

function PlatformIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === "TIKTOK") {
    return (
      <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52V6.78a4.85 4.85 0 0 1-1-.09z" />
      </svg>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" />
    </svg>
  );
}

const VIEW_PRESETS = ["1000", "5000", "10000", "25000"] as const;
const BUDGET_PRESETS = ["10000", "25000", "50000", "100000"] as const;
const CPM_PRESETS = ["80", "120", "180"] as const;

const STEPS = [
  { id: 0, title: "Format & Brief", subtitle: "Type, title & visuals" },
  { id: 1, title: "Targeting & Rules", subtitle: "Channels & targeting" },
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

function splitRuleLines(raw: string, label: string): string[] {
  const rules = raw.split("\n").map((rule) => rule.trim()).filter(Boolean);
  if (rules.length > 10) {
    throw new Error(`${label} can contain at most 10 rules.`);
  }
  if (rules.some((rule) => rule.length > 200)) {
    throw new Error(`Each ${label.toLowerCase()} rule must be 200 characters or fewer.`);
  }
  return rules;
}

function toggleListValue(raw: string, value: string): string {
  const current = splitList(raw);
  const exists = current.some((item) => item.toLowerCase() === value.toLowerCase());
  const next = exists
    ? current.filter((item) => item.toLowerCase() !== value.toLowerCase())
    : [...current, value];
  return next.join(", ");
}

function formatDateTimeLocal(daysFromNow: number): string {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
      <span className="block font-semibold text-copy-primary">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-copy-muted">{hint}</span> : null}
    </label>
  );
}

export function BrandCampaignForm({
  initial,
  mode,
  platformFeePercent = 0,
  isFeeLocked = false,
  submitLabel = "Save & submit for review",
  adminBrands,
}: {
  initial?: BrandCampaignFormInitial;
  mode: "create" | "edit";
  platformFeePercent?: number;
  isFeeLocked?: boolean;
  submitLabel?: string;
  adminBrands?: Array<{ id: string; name: string }>;
}) {
  const isAdminMode = Boolean(adminBrands);
  const router = useRouter();
  const [form, setForm] = useState<BrandCampaignFormInitial>(
    () => initial ?? createEmptyBrandCampaignForm(),
  );
  const [adminBrandId, setAdminBrandId] = useState<string>(() => adminBrands?.[0]?.id ?? "");
  const [isFeatured, setIsFeatured] = useState(false);
  const [mountTime] = useState(() => Date.now());
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [busyAction, setBusyAction] = useState<"draft" | "submit" | null>(null);
  const [uploadingField, setUploadingField] = useState<"assets" | "cover" | null>(null);
  const isSubmittingRef = useRef(false);
  // Track Brand Credit wallet balance for all-or-nothing campaign funding.
  const [walletBalanceSantim, setWalletBalanceSantim] = useState<number>(0);
  const [useBrandCredit, setUseBrandCredit] = useState(false);

  useEffect(() => {
    if (mode !== "create" || isAdminMode) return;
    fetch("/api/brand/wallet")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { balanceSantim?: number } | null) => {
        if (typeof json?.balanceSantim === "number") {
          setWalletBalanceSantim(json.balanceSantim);
        }
      })
      .catch(() => { });
  }, [mode, isAdminMode]);

  async function handleBlobUpload(kind: "assets" | "cover", file: File | undefined) {
    if (!file) return;
    setUploadingField(kind);
    try {
      const body = new FormData();
      body.append("kind", kind);
      body.append("file", file);
      const res = await fetch(isAdminMode ? "/api/admin/upload" : "/api/brand/upload", {
        method: "POST",
        body,
      });
      const data = (await res.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;
      if (!res.ok || !data?.url) {
        throw new Error(data?.error ?? "Upload failed.");
      }
      setForm((prev) => ({
        ...prev,
        ...(kind === "cover" ? { coverImageUrl: data.url! } : { assetsUrl: data.url! }),
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingField(null);
    }
  }

  function togglePlatform(platform: SocialPlatform) {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter((p) => p !== platform)
        : [...prev.platforms, platform],
    }));
  }

  function buildPayload() {
    const title = form.title.trim();
    if (title.length < 3) {
      throw new Error("Campaign title must be at least 3 characters.");
    }
    if (title.length > 120) {
      throw new Error("Campaign title must be 120 characters or fewer.");
    }

    const brief = form.brief.trim();
    if (brief.length < 10) {
      throw new Error("Campaign brief must be at least 10 characters.");
    }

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

    const trimmedBioLinkUrl = form.bioLinkUrl.trim();
    if (form.requiresBioLink && !isValidHttpsUrl(trimmedBioLinkUrl)) {
      throw new Error("Enter a valid HTTPS URL for the required link in bio.");
    }

    if (form.references.length > MAX_CAMPAIGN_REFERENCES) {
      throw new Error(`You can add up to ${MAX_CAMPAIGN_REFERENCES} reference links.`);
    }

    const normalizedReferences = form.references.map((ref, index) => {
      const label = ref.label.trim();
      const url = ref.url.trim();
      if (!label || label.length > MAX_REFERENCE_LABEL_LENGTH) {
        throw new Error(
          `Reference #${index + 1} needs a label between 1 and ${MAX_REFERENCE_LABEL_LENGTH} characters.`,
        );
      }
      if (!isValidHttpsUrl(url)) {
        throw new Error(`Reference #${index + 1} needs a valid HTTPS URL.`);
      }
      return { label, url };
    });

    return {
      title,
      brief,
      assetsUrl: form.assetsUrl.trim() || null,
      exampleVideoUrl: form.exampleVideoUrl.trim() || null,
      coverImageUrl: form.coverImageUrl.trim() || null,
      type: form.type,
      moderationMode: form.moderationMode,
      budgetSantim,
      cpmSantim,
      flatFeeSantim,
      minViews,
      capPerPostSantim,
      capPerCreatorSantim,
      maxSubsPerDay,
      categories: splitList(form.categories),
      languages: splitList(form.languages),
      platforms: form.platforms,
      dosRules: splitRuleLines(form.dosRules, "Do"),
      dontsRules: splitRuleLines(form.dontsRules, "Don't"),
      requiresBioLink: form.requiresBioLink,
      bioLinkUrl: form.requiresBioLink ? trimmedBioLinkUrl : null,
      references: normalizedReferences,
      endsAt: endsAtDate.toISOString(),
      rightsConfirmed: form.rightsConfirmed,
      ...(mode === "create" && !isAdminMode
        ? { useBrandCredit: useBrandCredit && walletBalanceSantim >= budgetSantim }
        : {}),
    };
  }

  async function saveCampaign(shouldSubmit: boolean) {
    if (isSubmittingRef.current || busyAction !== null) return;

    if (isAdminMode && !adminBrandId) {
      toast.error("Please select a brand for this campaign.");
      setStep(0);
      return;
    }
    let payload: ReturnType<typeof buildPayload>;
    try {
      payload = buildPayload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Check campaign fields.");
      return;
    }

    if (shouldSubmit && !payload.rightsConfirmed) {
      toast.error("Please confirm content rights and ownership before submitting for review.");
      setStep(2);
      return;
    }

    isSubmittingRef.current = true;
    setBusyAction(shouldSubmit ? "submit" : "draft");
    try {
      const url = isAdminMode
        ? "/api/admin/campaigns"
        : mode === "create"
          ? "/api/brand/campaigns"
          : `/api/brand/campaigns/${encodeURIComponent(form.id!)}`;
      const method = isAdminMode || mode === "create" ? "POST" : "PATCH";
      const requestBody = isAdminMode
        ? { ...payload, brandId: adminBrandId, isFeatured }
        : payload;

      const saveRes = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const saveJson = (await saveRes.json().catch(() => ({}))) as {
        error?: string;
        campaign?: { id: string };
      };
      if (!saveRes.ok || !saveJson.campaign) {
        throw new Error(saveJson.error || "Could not save campaign draft.");
      }

      const campaignId = saveJson.campaign.id;

      if (shouldSubmit && !isAdminMode) {
        const submitRes = await fetch(
          `/api/brand/campaigns/${encodeURIComponent(campaignId)}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rightsConfirmed: payload.rightsConfirmed }),
          },
        );
        const submitJson = (await submitRes.json()) as {
          error?: string;
          campaign?: { platformFeePercent?: number };
        };
        if (!submitRes.ok) {
          throw new Error(
            submitJson.error || "Draft saved, but submission for review failed.",
          );
        }
        if (
          typeof submitJson.campaign?.platformFeePercent === "number" &&
          submitJson.campaign.platformFeePercent !== platformFeePercent
        ) {
          toast.info(
            `Campaign submitted. Platform service fee locked at ${submitJson.campaign.platformFeePercent}%.`,
          );
        }
      }

      if (isAdminMode) {
        toast.success("Campaign created and submitted for review.");
        router.push(`/admin/campaigns/${campaignId}`);
      } else {
        toast.success(
          shouldSubmit
            ? "Campaign submitted for review."
            : mode === "create"
              ? "Campaign draft saved."
              : "Campaign draft updated.",
        );
        router.push(`/brand/campaigns/${campaignId}`);
      }
      router.refresh();
    } catch (err) {
      isSubmittingRef.current = false;
      setBusyAction(null);
      toast.error(err instanceof Error ? err.message : "Request failed.");
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isAdminMode) {
      if (step === 2) {
        void saveCampaign(true);
      }
      return;
    }
    void saveCampaign(false);
  }

  const estimator = useMemo(() => {
    const budgetSantim = parseEtbToSantim(form.budgetEtb) ?? 0;
    const cpmSantim = parseEtbToSantim(form.cpmEtb) ?? 0;
    const flatSantim = parseEtbToSantim(form.flatFeeEtb) ?? 0;
    const safeFeePercent = Math.max(0, Math.floor(platformFeePercent));
    const maxCreatorPool = Math.floor(
      (budgetSantim * 100) / (100 + safeFeePercent),
    );
    const maxPlatformFee = Math.max(0, budgetSantim - maxCreatorPool);
    const estViews =
      cpmSantim > 0 ? Math.floor((maxCreatorPool / cpmSantim) * 1000) : null;
    const creatorPoolPct =
      budgetSantim > 0 ? (maxCreatorPool / budgetSantim) * 100 : 100;
    const feeBarPct = Math.max(0, 100 - creatorPoolPct);
    return {
      budgetSantim,
      cpmSantim,
      flatSantim,
      maxCreatorPool,
      maxPlatformFee,
      estViews,
      creatorPoolPct,
      feeBarPct,
    };
  }, [form.budgetEtb, form.cpmEtb, form.flatFeeEtb, platformFeePercent]);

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

  const selectedTypeMeta = CAMPAIGN_TYPES.find((t) => t.value === form.type) ?? CAMPAIGN_TYPES[0];
  const SelectedTypeIcon = selectedTypeMeta.icon;
  const selectedCategories = splitList(form.categories);
  const selectedLanguages = splitList(form.languages);
  const validCoverUrl = form.coverImageUrl.trim().startsWith("https://")
    ? form.coverImageUrl.trim()
    : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Visual Stepper */}
      <nav
        aria-label="Campaign builder steps"
        className="rounded-2xl border border-surface-border bg-surface p-2"
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {STEPS.map((item) => {
            const active = step === item.id;
            const completed = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(item.id)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all",
                  active
                    ? "bg-brand text-on-brand shadow-sm"
                    : "text-copy-secondary hover:bg-subtle hover:text-copy-primary",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-xl font-mono text-xs font-bold",
                    active
                      ? "bg-white/20 text-on-brand"
                      : completed
                        ? "bg-brand-dim text-brand"
                        : "bg-subtle text-copy-primary",
                  )}
                >
                  {completed ? <Check className="size-4" aria-hidden="true" /> : item.id + 1}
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
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-subtle">
          <div
            className="h-full rounded-full bg-brand transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(20rem,0.9fr)] lg:items-start">
        <div className="rounded-2xl border border-surface-border bg-surface p-6">
          {step === 0 ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Format &amp; brief</h2>
              </div>

              {adminBrands && (
                <Field label="Brand workspace">
                  <select
                    required
                    value={adminBrandId}
                    onChange={(e) => setAdminBrandId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-surface-border bg-base px-3 text-sm text-copy-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <option value="">Select a brand</option>
                    {adminBrands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {/* Visual Format Cards */}
              <div className="grid gap-3 sm:grid-cols-2">
                {CAMPAIGN_TYPES.map((option) => {
                  const selected = form.type === option.value;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, type: option.value }))}
                      className={cn(
                        "group relative flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
                        selected
                          ? "border-brand bg-brand-dim shadow-sm"
                          : "border-surface-border bg-base hover:border-brand/40 hover:bg-subtle/60",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                          selected
                            ? "bg-brand text-on-brand"
                            : "bg-subtle text-copy-primary group-hover:bg-brand-dim group-hover:text-brand",
                        )}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-copy-primary">{option.label}</p>
                          {selected && <Check className="size-4 shrink-0 text-brand" aria-hidden="true" />}
                        </div>
                        <p className="mt-0.5 text-xs leading-5 text-copy-secondary">{option.tagline}</p>
                      </div>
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
                  className="h-11 rounded-xl bg-base"
                />
              </Field>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-copy-primary">Creative brief</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-copy-muted">
                      <Sparkles className="size-3 text-brand" aria-hidden="true" />
                      Quick fill:
                    </span>
                    {BRIEF_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, brief: tpl.text }))}
                        className="rounded-full border border-surface-border bg-base px-2.5 py-1 text-[11px] font-semibold text-copy-secondary transition-colors hover:border-brand hover:text-brand"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Textarea
                  required
                  minLength={10}
                  maxLength={8000}
                  rows={4}
                  value={form.brief}
                  onChange={(e) => setForm((prev) => ({ ...prev, brief: e.target.value }))}
                  placeholder="Describe hooks, required captions, audio/logo placement, and what gets a clip rejected."
                  className="rounded-xl bg-base"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Brand assets URL"
                  hint="Upload a file/ZIP (up to 50 MB) or paste a Drive, Dropbox, or direct link."
                >
                  <div className="flex items-center gap-2">
                    <Input
                      type="url"
                      value={form.assetsUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, assetsUrl: e.target.value }))}
                      placeholder="https://drive.google.com/..."
                      className="h-11 rounded-xl bg-base"
                    />
                    <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-edge bg-surface px-3 text-xs font-semibold text-copy-primary transition-colors hover:bg-muted">
                      {uploadingField === "assets" ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>{uploadingField === "assets" ? "Uploading" : "Upload"}</span>
                      <input
                        type="file"
                        className="sr-only"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          void handleBlobUpload("assets", file);
                        }}
                      />
                    </label>
                  </div>
                </Field>

                <Field
                  label="Example video URL"
                  hint="Optional public TikTok, Instagram, YouTube, or direct video link. Creators open it when needed."
                >
                  <Input
                    type="url"
                    value={form.exampleVideoUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, exampleVideoUrl: e.target.value }))}
                    placeholder="https://www.tiktok.com/@brand/video/..."
                    className="h-11 rounded-xl bg-base"
                  />
                </Field>

                <Field
                  label="Cover image URL (optional)"
                  hint="Upload PNG/JPG/WebP (up to 5 MB) or paste an HTTPS image URL."
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        type="url"
                        value={form.coverImageUrl}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                        }
                        placeholder="https://..."
                        className="h-11 rounded-xl bg-base"
                      />
                      <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-edge bg-surface px-3 text-xs font-semibold text-copy-primary transition-colors hover:bg-muted">
                        {uploadingField === "cover" ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>{uploadingField === "cover" ? "Uploading" : "Upload"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="sr-only"
                          disabled={uploadingField !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            void handleBlobUpload("cover", file);
                          }}
                        />
                      </label>
                    </div>
                    {form.coverImageUrl ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-edge bg-surface px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={form.coverImageUrl}
                            alt="Cover preview"
                            className="h-9 w-14 shrink-0 rounded-lg object-cover"
                          />
                          <span className="truncate text-xs text-copy-secondary">
                            Cover image ready
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, coverImageUrl: "" }))}
                          className="rounded-lg p-1 text-copy-tertiary hover:bg-muted hover:text-copy-primary"
                          aria-label="Remove cover image"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </Field>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Platforms &amp; targeting</h2>
              </div>

              {/* Visual Platform Cards */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-copy-primary">Eligible platforms</p>
                  <span className="text-xs text-copy-muted">
                    {form.platforms.length === 0 ? "All 3 platforms allowed" : `${form.platforms.length} selected`}
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {PLATFORMS.map((platform) => {
                    const checked = form.platforms.includes(platform.value);
                    return (
                      <button
                        key={platform.value}
                        type="button"
                        onClick={() => togglePlatform(platform.value)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all",
                          checked
                            ? "border-brand bg-brand-dim text-brand"
                            : "border-surface-border bg-base text-copy-secondary hover:bg-subtle",
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              "grid size-7 place-items-center rounded-lg",
                              checked ? "bg-brand text-on-brand" : "bg-subtle text-copy-primary",
                            )}
                          >
                            <PlatformIcon platform={platform.value} />
                          </span>
                          <span className="text-sm font-semibold">{platform.label}</span>
                        </span>
                        {checked && <Check className="size-4 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Category & Language Pills */}
              <div className="space-y-4 rounded-2xl border border-surface-border bg-base p-4">
                <div>
                  <p className="text-xs font-semibold text-copy-primary">Categories / niches</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {CREATOR_CATEGORIES.map((category) => {
                      const active = selectedCategories.some(
                        (c) => c.toLowerCase() === category.toLowerCase(),
                      );
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              categories: toggleListValue(prev.categories, category),
                            }))
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                            active
                              ? "border-brand bg-brand text-on-brand"
                              : "border-surface-border bg-surface text-copy-secondary hover:border-brand/40",
                          )}
                        >
                          {active && <Check className="size-3" aria-hidden="true" />}
                          {category}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-border-subtle pt-4">
                  <p className="text-xs font-semibold text-copy-primary">Content languages</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {CONTENT_LANGUAGES.map((language) => {
                      const active = selectedLanguages.some(
                        (l) => l.toLowerCase() === language.toLowerCase(),
                      );
                      return (
                        <button
                          key={language}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              languages: toggleListValue(prev.languages, language),
                            }))
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                            active
                              ? "border-brand bg-brand text-on-brand"
                              : "border-surface-border bg-surface text-copy-secondary hover:border-brand/40",
                          )}
                        >
                          {active && <Check className="size-3" aria-hidden="true" />}
                          {language}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Do" hint="One clear instruction per line. Up to 10 rules, 200 characters each.">
                  <Textarea
                    rows={4}
                    maxLength={2200}
                    value={form.dosRules}
                    onChange={(e) => setForm((prev) => ({ ...prev, dosRules: e.target.value }))}
                    placeholder="Tag @yourchannel in the caption"
                    className="rounded-xl bg-base"
                  />
                </Field>
                <Field label="Don't" hint="List anything creators must avoid.">
                  <Textarea
                    rows={4}
                    maxLength={2200}
                    value={form.dontsRules}
                    onChange={(e) => setForm((prev) => ({ ...prev, dontsRules: e.target.value }))}
                    placeholder="Don't make unverified product claims"
                    className="rounded-xl bg-base"
                  />
                </Field>
              </div>

              {/* Minimum views with quick presets */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Field label="Min views per post">
                    <Input
                      required
                      inputMode="numeric"
                      value={form.minViews}
                      onChange={(e) => setForm((prev) => ({ ...prev, minViews: e.target.value }))}
                      placeholder="1000"
                      className="h-10 rounded-xl bg-base font-mono"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-1">
                    {VIEW_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, minViews: preset }))}
                        className={cn(
                          "rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors",
                          form.minViews === preset
                            ? "border-brand bg-brand-dim text-brand"
                            : "border-surface-border bg-base text-copy-muted hover:text-copy-primary",
                        )}
                      >
                        {Number(preset) / 1000}K
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="Max clips / day" hint="Per creator">
                  <Input
                    inputMode="numeric"
                    value={form.maxSubsPerDay}
                    onChange={(e) => setForm((prev) => ({ ...prev, maxSubsPerDay: e.target.value }))}
                    placeholder="3"
                    className="h-10 rounded-xl bg-base font-mono"
                  />
                </Field>
              </div>

              {/* Other content requirements: Link in bio */}
              <div className="space-y-3 rounded-xl border border-surface-border bg-base/60 p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-copy-muted">
                    Other content requirements
                  </p>
                  <p className="mt-0.5 text-xs text-copy-secondary">
                    Optional profile instructions shown to creators before they post.
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-surface-border bg-surface p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={form.requiresBioLink}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        requiresBioLink: e.target.checked,
                        bioLinkUrl: e.target.checked ? prev.bioLinkUrl : "",
                      }))
                    }
                    className="mt-0.5 size-4 rounded border-surface-border text-brand"
                  />
                  <div className="space-y-0.5">
                    <span className="font-semibold text-copy-primary">
                      Ask creators to add a link in bio
                    </span>
                    <p className="text-xs text-copy-muted">
                      Creators will be asked to place your HTTPS URL in their profile bio during the campaign (checked during manual review).
                    </p>
                  </div>
                </label>

                {form.requiresBioLink ? (
                  <Field
                    label="Required bio link URL"
                    hint="Must be an HTTPS website or app download link (max 2,048 characters)."
                  >
                    <Input
                      type="url"
                      required
                      maxLength={MAX_REFERENCE_URL_LENGTH}
                      value={form.bioLinkUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, bioLinkUrl: e.target.value }))}
                      placeholder="https://yourbrand.com/download"
                      className="h-10 rounded-xl bg-base"
                    />
                  </Field>
                ) : null}
              </div>

              {/* Reference materials */}
              <div className="space-y-3 rounded-xl border border-surface-border bg-base/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-copy-muted">
                      <Link2 className="size-3.5 text-brand" aria-hidden="true" />
                      Reference materials ({form.references.length}/{MAX_CAMPAIGN_REFERENCES})
                    </p>
                    <p className="mt-0.5 text-xs text-copy-secondary">
                      Add up to 10 ordered HTTPS links (product pages, scripts, or inspiration). Keep your Brand assets URL and Example video URL in Step 1.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={form.references.length >= MAX_CAMPAIGN_REFERENCES}
                    onClick={() =>
                      setForm((prev) =>
                        prev.references.length >= MAX_CAMPAIGN_REFERENCES
                          ? prev
                          : {
                              ...prev,
                              references: [...prev.references, { label: "", url: "" }],
                            },
                      )
                    }
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Add reference link
                  </Button>
                </div>

                {form.references.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-surface-border bg-surface/60 px-3.5 py-3 text-xs text-copy-muted">
                    No reference links added yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {form.references.map((ref, index) => (
                      <div
                        key={index}
                        className="grid gap-2 rounded-xl border border-surface-border bg-surface p-3 sm:grid-cols-[auto_1fr_1.4fr_auto]"
                      >
                        <span className="flex h-10 items-center font-mono text-xs font-semibold text-copy-muted">
                          #{index + 1}
                        </span>
                        <Input
                          type="text"
                          required
                          maxLength={MAX_REFERENCE_LABEL_LENGTH}
                          value={ref.label}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              references: prev.references.map((item, idx) =>
                                idx === index ? { ...item, label: e.target.value } : item,
                              ),
                            }))
                          }
                          placeholder="Label (e.g. Product landing page)"
                          aria-label={`Reference ${index + 1} label`}
                          className="h-10 rounded-xl bg-base"
                        />
                        <Input
                          type="url"
                          required
                          maxLength={MAX_REFERENCE_URL_LENGTH}
                          value={ref.url}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              references: prev.references.map((item, idx) =>
                                idx === index ? { ...item, url: e.target.value } : item,
                              ),
                            }))
                          }
                          placeholder="https://..."
                          aria-label={`Reference ${index + 1} URL`}
                          className="h-10 rounded-xl bg-base"
                        />
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() =>
                              setForm((prev) => {
                                if (index === 0) return prev;
                                const next = [...prev.references];
                                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                return { ...prev, references: next };
                              })
                            }
                            aria-label={`Move reference ${index + 1} up`}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-surface-border bg-base text-copy-secondary transition-colors hover:text-copy-primary disabled:opacity-40"
                          >
                            <ArrowUp className="size-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === form.references.length - 1}
                            onClick={() =>
                              setForm((prev) => {
                                if (index >= prev.references.length - 1) return prev;
                                const next = [...prev.references];
                                [next[index], next[index + 1]] = [next[index + 1], next[index]];
                                return { ...prev, references: next };
                              })
                            }
                            aria-label={`Move reference ${index + 1} down`}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-surface-border bg-base text-copy-secondary transition-colors hover:text-copy-primary disabled:opacity-40"
                          >
                            <ArrowDown className="size-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                references: prev.references.filter((_, idx) => idx !== index),
                              }))
                            }
                            aria-label={`Remove reference ${index + 1}`}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-surface-border bg-base text-state-error transition-colors hover:bg-state-error/10"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">ETB budget, pricing &amp; launch</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Field label="Total budget (ETB)">
                    <Input
                      required
                      inputMode="decimal"
                      value={form.budgetEtb}
                      onChange={(e) => setForm((prev) => ({ ...prev, budgetEtb: e.target.value }))}
                      placeholder="50000"
                      className="h-11 rounded-xl bg-base font-mono"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-1">
                    {BUDGET_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, budgetEtb: preset }))}
                        className={cn(
                          "rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors",
                          form.budgetEtb === preset
                            ? "border-brand bg-brand-dim text-brand"
                            : "border-surface-border bg-base text-copy-muted hover:text-copy-primary",
                        )}
                      >
                        {Number(preset) / 1000}K
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Field label="CPM (ETB / 1K views)" hint="Optional if flat fee set">
                    <Input
                      inputMode="decimal"
                      value={form.cpmEtb}
                      onChange={(e) => setForm((prev) => ({ ...prev, cpmEtb: e.target.value }))}
                      placeholder="120"
                      className="h-11 rounded-xl bg-base font-mono"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-1">
                    {CPM_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, cpmEtb: preset }))}
                        className={cn(
                          "rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors",
                          form.cpmEtb === preset
                            ? "border-brand bg-brand-dim text-brand"
                            : "border-surface-border bg-base text-copy-muted hover:text-copy-primary",
                        )}
                      >
                        {preset} ETB
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="Flat fee / post (ETB)" hint="Bonus or fixed rate">
                  <Input
                    inputMode="decimal"
                    value={form.flatFeeEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, flatFeeEtb: e.target.value }))}
                    placeholder="0"
                    className="h-11 rounded-xl bg-base font-mono"
                  />
                </Field>
              </div>

              {mode === "create" && !isAdminMode && walletBalanceSantim > 0 && (() => {
                const currentBudgetSantim = parseEtbToSantim(form.budgetEtb) ?? 0;
                const canPayWithCredit = currentBudgetSantim > 0 && walletBalanceSantim >= currentBudgetSantim;
                return (
                  <label
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
                      canPayWithCredit
                        ? useBrandCredit
                          ? "border-brand bg-brand-dim/20 text-copy-primary"
                          : "border-surface-border bg-base text-copy-secondary hover:bg-subtle cursor-pointer"
                        : "border-surface-border bg-subtle/50 text-copy-muted cursor-not-allowed",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-brand"
                      disabled={!canPayWithCredit}
                      checked={canPayWithCredit && useBrandCredit}
                      onChange={(e) => setUseBrandCredit(e.target.checked)}
                    />
                    <span>
                      <strong className="block font-semibold text-copy-primary">
                        Pay 100% with Brand Credit (Available: {formatEtb(walletBalanceSantim)})
                      </strong>
                      {canPayWithCredit
                        ? "Your campaign will be marked deposit-verified immediately."
                        : `Insufficient Brand Credit for this budget. Lower the budget to ${formatEtb(walletBalanceSantim)} or less, or use Bank Deposit.`}
                    </span>
                  </label>
                );
              })()}

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Cap per post (ETB)" hint="Optional">
                  <Input
                    inputMode="decimal"
                    value={form.capPerPostEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, capPerPostEtb: e.target.value }))}
                    placeholder="5000"
                    className="h-10 rounded-xl bg-base font-mono"
                  />
                </Field>

                <Field label="Cap per creator (ETB)" hint="Optional">
                  <Input
                    inputMode="decimal"
                    value={form.capPerCreatorEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, capPerCreatorEtb: e.target.value }))}
                    placeholder="15000"
                    className="h-10 rounded-xl bg-base font-mono"
                  />
                </Field>

                <div className="space-y-2">
                  <Field label="Campaign end date">
                    <Input
                      required
                      type="datetime-local"
                      value={form.endsAt}
                      onChange={(e) => setForm((prev) => ({ ...prev, endsAt: e.target.value }))}
                      className="h-10 rounded-xl bg-base font-mono"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-1">
                    {([7, 14, 30] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, endsAt: formatDateTimeLocal(days) }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-base px-2 py-0.5 text-[11px] font-semibold text-copy-muted hover:text-copy-primary"
                      >
                        <Calendar className="size-3" aria-hidden="true" />
                        +{days}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {isAdminMode && (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-surface-border bg-base p-4 text-sm font-medium text-copy-primary">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="size-4 accent-brand"
                  />
                  Featured campaign (pin to Discover featured section)
                </label>
              )}

              <div className="rounded-2xl border border-surface-border bg-base p-4">
                <h3 className="text-sm font-bold text-copy-primary">Rights &amp; ownership attestation</h3>
                <label className="mt-2.5 flex cursor-pointer items-start gap-3 text-xs leading-5 text-copy-secondary">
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
                    music, logos, and brand assets provided for this campaign, and authorizes EYETAYE
                    creators to edit and publish derivative clips on social platforms.
                  </span>
                </label>
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" className="min-h-10 rounded-xl">
                <Link
                  href={
                    isAdminMode
                      ? "/admin/campaigns"
                      : mode === "edit" && form.id
                        ? `/brand/campaigns/${form.id}`
                        : "/brand/campaigns"
                  }
                >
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
              {!isAdminMode && (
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
              )}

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

        {/* Visual Live Card Preview + Budget Split */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-brand">
              {validCoverUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={validCoverUrl}
                  alt="Campaign cover preview"
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#252A34] to-[#0A0A0C] text-white/90">
                  <SelectedTypeIcon className="size-8" aria-hidden="true" />
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/70">
                    <ImageIcon className="size-3" aria-hidden="true" />
                    Add cover URL for custom art
                  </span>
                </div>
              )}
              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <span className="rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                  {form.type}
                </span>
                <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#252A34]">
                  Live preview
                </span>
              </div>
            </div>

            <div className="space-y-3.5 p-5">
              <div>
                <h3 className="line-clamp-2 text-base font-bold text-copy-primary">
                  {form.title.trim() || "Your campaign title"}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-copy-secondary">
                  {form.brief.trim() ||
                    "Creators will see your creative brief, hooks, and deliverables here."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(form.platforms.length > 0 ? form.platforms : (["TIKTOK", "INSTAGRAM", "YOUTUBE"] as SocialPlatform[])).map(
                  (platform) => {
                    const label = PLATFORMS.find((x) => x.value === platform)?.label ?? platform;
                    return (
                      <span
                        key={platform}
                        title={label}
                        aria-label={label}
                        className="grid size-7 place-items-center rounded-lg border border-border-subtle bg-base text-copy-secondary"
                      >
                        <PlatformIcon platform={platform} />
                      </span>
                    );
                  },
                )}
                {selectedCategories.map((category) => (
                  <span
                    key={category}
                    className="rounded-lg border border-brand/20 bg-brand-dim px-2.5 py-1 text-[11px] font-semibold text-brand"
                  >
                    {category}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-border-subtle pt-3">
                <div>
                  <p className="text-[11px] text-copy-muted">Payout rate</p>
                  <p className="font-mono text-sm font-bold tabular-nums text-brand">
                    {estimator.cpmSantim > 0
                      ? `${formatEtb(estimator.cpmSantim)} / 1K`
                      : estimator.flatSantim > 0
                        ? `${formatEtb(estimator.flatSantim)} flat`
                        : "Set rate"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-copy-muted">Total budget</p>
                  <p className="font-mono text-sm font-bold tabular-nums text-copy-primary">
                    {estimator.budgetSantim > 0 ? formatEtb(estimator.budgetSantim) : "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Visual Settlement Split */}
          <div className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-copy-primary">ETB Settlement Split</h3>
              {estimator.estViews !== null && (
                <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-brand">
                  <Eye className="size-3.5" aria-hidden="true" />
                  ~{estimator.estViews.toLocaleString("en-ET")}
                </span>
              )}
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
              <div className="flex h-full w-full">
                <div
                  className="h-full bg-brand"
                  style={{ width: `${estimator.creatorPoolPct}%` }}
                />
                {estimator.feeBarPct > 0 ? (
                  <div
                    className="h-full bg-amber-500/70"
                    style={{ width: `${estimator.feeBarPct}%` }}
                  />
                ) : null}
              </div>
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-copy-muted">
                  <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
                  Creator payout pool
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-copy-primary">
                  {formatEtb(estimator.maxCreatorPool)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-copy-muted">
                  <span className="size-2 rounded-full bg-amber-500/70" aria-hidden="true" />
                  {platformFeePercent}% platform fee (on creator payouts)
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-copy-secondary">
                  {formatEtb(estimator.maxPlatformFee)}
                </dd>
              </div>
            </dl>
            <p className="text-[11px] text-copy-muted">
              {isFeeLocked
                ? `Locked service fee: ${platformFeePercent}% of settled creator payouts.`
                : `Current fee: ${platformFeePercent}% (locked when submitted).`}
            </p>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-surface-border bg-surface p-5">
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
                    <span className={item.ready ? "font-medium text-copy-primary" : "text-copy-muted"}>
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
