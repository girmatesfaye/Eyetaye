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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  ImageIcon,
  Link2,
  Music2,
  Pencil,
  Plus,
  Save,
  Scissors,
  Send,
  Stamp,
  Trash2,
  Upload,
  Video,
  X,
  XCircle,
} from "lucide-react";
import type { CampaignType, SocialPlatform } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

const FORMAT_DEFAULTS: Record<
  CampaignType,
  {
    titlePlaceholder: string;
    briefPlaceholder: string;
    briefTemplates: { label: string; text: string }[];
    doSuggestions: string[];
    dontSuggestions: string[];
  }
> = {
  CLIPPING: {
    titlePlaceholder: "e.g. Addis Coffee Podcast Clips — Season 2",
    briefPlaceholder:
      "Describe the best moments to clip, hook text style, caption requirements, and what gets a clip rejected.",
    briefTemplates: [
      {
        label: "Podcast highlight",
        text: "Clip the strongest 20–45s moment with bold hook text in the first 2 seconds, clean auto-captions, and our channel tag in the description.",
      },
      {
        label: "Livestream moment",
        text: "Cut high-energy reactions or funny moments under 45 seconds, crop tightly to the speaker, and keep background music subtle.",
      },
      {
        label: "Founder soundbite",
        text: "Pull one sharp insight or story per clip, open directly on the hook sentence, and add clean readable captions.",
      },
    ],
    doSuggestions: [
      "Keep video vertical (9:16)",
      "Add bold hook text in first 2s",
      "Use clean readable captions",
      "Tag the brand account",
    ],
    dontSuggestions: [
      "No watermarks or re-uploads",
      "No misleading headlines",
      "No dead air at the start",
    ],
  },
  MUSIC: {
    titlePlaceholder: "e.g. New Single Release — TikTok Sound Push",
    briefPlaceholder:
      "Share the exact hook/timestamp to use, mood/visual style, and how long the official sound must stay audible.",
    briefTemplates: [
      {
        label: "Beat-drop edit",
        text: "Use the official sound from the asset link, sync cuts to the beat drop, and keep the track audible for at least 15 seconds.",
      },
      {
        label: "Lyric visual",
        text: "Feature the chorus with clean on-screen lyrics over aesthetic B-roll or lifestyle clips that match the track mood.",
      },
      {
        label: "Dance / trend",
        text: "Build a repeatable 12–20s move or transition on the chorus so viewers can easily remix the sound.",
      },
    ],
    doSuggestions: [
      "Use the official sound link",
      "Keep track audible for 15s+",
      "Sync cuts to the beat drop",
      "Credit the artist in caption",
    ],
    dontSuggestions: [
      "No sped-up or distorted audio",
      "No competing background music",
      "No unrelated shock content",
    ],
  },
  LOGO: {
    titlePlaceholder: "e.g. Brand Watermark Placement — High-Reach Edits",
    briefPlaceholder:
      "Explain where the logo/watermark should sit, minimum visibility duration, and what kind of content fits your brand.",
    briefTemplates: [
      {
        label: "Corner watermark",
        text: "Place our official logo cleanly in the top or bottom safe area for the full video without covering captions or faces.",
      },
      {
        label: "Intro/outro sting",
        text: "Feature a 1.5s logo reveal in the first 3 seconds or end card, paired with high-retention vertical edits.",
      },
      {
        label: "Clean overlay",
        text: "Use the transparent PNG from our brand assets at clear visibility and avoid heavily stretching or recoloring the mark.",
      },
    ],
    doSuggestions: [
      "Keep logo in safe zone",
      "Use the official PNG asset",
      "Keep watermark clearly visible",
    ],
    dontSuggestions: [
      "No stretching or recoloring logo",
      "No political or offensive content",
      "No competitor branding in frame",
    ],
  },
  UGC: {
    titlePlaceholder: "e.g. Product Demo & Honest Review Reels",
    briefPlaceholder:
      "Walk creators through the hook, product shot, key benefit to mention, and natural filming style you want.",
    briefTemplates: [
      {
        label: "Product demo",
        text: "Film a natural 15–30s vertical video showing the product in use, highlight one clear benefit, and avoid competitor logos.",
      },
      {
        label: "Honest review",
        text: "Share a genuine first-impression reaction in natural lighting, show the product clearly in the first 3 seconds, and speak directly to camera.",
      },
      {
        label: "Problem → solution",
        text: "Open with a relatable everyday problem, introduce our product as the fix, and end with a soft call to action.",
      },
    ],
    doSuggestions: [
      "Show product in first 3 seconds",
      "Film in bright natural lighting",
      "Keep video vertical (9:16)",
      "Speak naturally to camera",
    ],
    dontSuggestions: [
      "No unverified product claims",
      "No competitor logos visible",
      "No robotic script reading",
    ],
  },
};

const DRAFT_AUTOSAVE_KEY = "eyeta:brand-campaign-draft:v1";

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
  { id: 1, title: "Targeting & Rules", subtitle: "Channels & rules" },
  { id: 2, title: "Budget & Rights", subtitle: "ETB pricing & rights" },
  { id: 3, title: "Review & Fund", subtitle: "Confirm & submit" },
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

function defaultCreatorCapEtb(budgetRaw: string): string {
  const santim = parseEtbToSantim(budgetRaw);
  if (!santim || santim <= 0) return "";
  const twentyPctSantim = Math.max(100, Math.floor((santim * 20) / 100));
  return (twentyPctSantim / 100).toFixed(2).replace(/\.00$/, "");
}

function RuleListEditor({
  label,
  tone,
  value,
  onChange,
  placeholder,
  suggestions,
}: {
  label: string;
  tone: "do" | "dont";
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  suggestions: string[];
}) {
  const [draft, setDraft] = useState("");
  const rules = splitRuleLinesSafe(value);
  const isDo = tone === "do";
  const atLimit = rules.length >= 10;

  function addRule(text: string) {
    const trimmed = text.trim().slice(0, 200);
    if (!trimmed || atLimit) return;
    if (rules.some((r) => r.toLowerCase() === trimmed.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...rules, trimmed].join("\n"));
    setDraft("");
  }

  function removeRule(index: number) {
    const next = rules.filter((_, i) => i !== index);
    onChange(next.join("\n"));
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-4",
        isDo
          ? "border-[#06D6A0]/30 bg-[#06D6A0]/[0.06]"
          : "border-error/25 bg-error/[0.04]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-copy-primary">
          {isDo ? (
            <CheckCircle2 className="size-4 text-[#059669] dark:text-[#06D6A0]" aria-hidden="true" />
          ) : (
            <XCircle className="size-4 text-error" aria-hidden="true" />
          )}
          {label}
        </span>
        <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-copy-muted">
          {rules.length}/10
        </span>
      </div>

      {/* Add new rule input */}
      <div className="flex items-center gap-2">
        <Input
          value={draft}
          maxLength={200}
          disabled={atLimit}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addRule(draft);
            }
          }}
          placeholder={atLimit ? "Max 10 rules reached" : placeholder}
          className="h-11 min-w-0 flex-1 rounded-xl border-surface-border bg-surface px-3.5 text-sm placeholder:text-copy-muted"
        />
        <Button
          type="button"
          size="icon"
          variant={isDo ? "default" : "outline"}
          disabled={atLimit || !draft.trim()}
          onClick={() => addRule(draft)}
          aria-label={`Add ${label.toLowerCase()} rule`}
          title={`Add ${label.toLowerCase()} rule`}
          className={cn(
            "size-11 shrink-0 rounded-full",
            isDo && "bg-[#059669] text-white hover:bg-[#047857] dark:bg-[#06D6A0] dark:text-[#0A0F14]",
          )}
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Quick suggestions */}
      {!atLimit && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions
            .filter((s) => !rules.some((r) => r.toLowerCase() === s.toLowerCase()))
            .map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => addRule(suggestion)}
                className="rounded-full border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-medium text-copy-secondary transition-colors hover:border-brand hover:text-brand"
              >
                + {suggestion}
              </button>
            ))}
        </div>
      )}

      {/* Added rules list */}
      {rules.length > 0 ? (
        <ul className="space-y-1.5">
          {rules.map((rule, index) => (
            <li
              key={`${index}-${rule}`}
              className="flex items-start justify-between gap-2 rounded-xl border border-surface-border bg-surface px-3 py-2 text-xs text-copy-primary"
            >
              <span className="flex min-w-0 items-start gap-2 leading-relaxed">
                {isDo ? (
                  <Check className="mt-0.5 size-3.5 shrink-0 text-[#059669] dark:text-[#06D6A0]" aria-hidden="true" />
                ) : (
                  <X className="mt-0.5 size-3.5 shrink-0 text-error" aria-hidden="true" />
                )}
                <span className="break-words">{rule}</span>
              </span>
              <button
                type="button"
                onClick={() => removeRule(index)}
                aria-label={`Remove ${label.toLowerCase()} rule`}
                className="shrink-0 rounded-full p-0.5 text-copy-muted transition-colors hover:bg-subtle hover:text-copy-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-copy-muted">
          Type a rule and press Enter, or tap a quick suggestion above.
        </p>
      )}
    </div>
  );
}

function splitRuleLinesSafe(raw: string): string[] {
  return raw.split("\n").map((rule) => rule.trim()).filter(Boolean).slice(0, 10);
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

export type BrandCampaignFormInitialWithFunding = BrandCampaignFormInitial & {
  fundingMode?: "PREPAID" | "UNFUNDED";
  perksSummary?: string | null;
};

export function BrandCampaignForm({
  initial,
  mode,
  platformFeePercent = 0,
  submitLabel = "Save & submit for review",
  adminBrands,
}: {
  initial?: BrandCampaignFormInitialWithFunding;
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
  const [capPerCreatorTouched, setCapPerCreatorTouched] = useState(
    () => Boolean(initial?.capPerCreatorEtb),
  );
  const [fundingMode, setFundingMode] = useState<"PREPAID" | "UNFUNDED">(
    () => initial?.fundingMode ?? "PREPAID",
  );
  const [perksSummary, setPerksSummary] = useState<string>(
    () => initial?.perksSummary ?? "",
  );
  const [hasActiveUnfundedAccess, setHasActiveUnfundedAccess] = useState(false);
  const [unfundedCredits, setUnfundedCredits] = useState(0);
  const [adminBrandId, setAdminBrandId] = useState<string>(() => adminBrands?.[0]?.id ?? "");
  const [isFeatured, setIsFeatured] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [busyAction, setBusyAction] = useState<"draft" | "submit" | null>(null);
  const [checkoutError, setCheckoutError] = useState<{ campaignId: string; message: string } | null>(null);
  const [retryingCheckout, setRetryingCheckout] = useState(false);
  const [uploadingField, setUploadingField] = useState<"assets" | "cover" | null>(null);
  const isSubmittingRef = useRef(false);
  // Track Brand Credit wallet balance for all-or-nothing campaign funding.
  const [walletBalanceSantim, setWalletBalanceSantim] = useState<number>(0);
  const [useBrandCredit, setUseBrandCredit] = useState(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showCoverUrlInput, setShowCoverUrlInput] = useState(
    () => Boolean(initial?.coverImageUrl),
  );
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [showAdvancedRules, setShowAdvancedRules] = useState(
    () =>
      Boolean(
        initial?.maxSubsPerDay ||
        initial?.requiresBioLink ||
        (initial?.references && initial.references.length > 0),
      ),
  );
  const [showAdvancedPricing, setShowAdvancedPricing] = useState(
    () =>
      Boolean(
        (initial?.flatFeeEtb && initial.flatFeeEtb !== "0") ||
        initial?.capPerPostEtb,
      ),
  );
  const [restoredDraftAt, setRestoredDraftAt] = useState<string | null>(null);
  const hasCheckedAutosaveRef = useRef(false);

  const formatDefaults = FORMAT_DEFAULTS[form.type] ?? FORMAT_DEFAULTS.CLIPPING;

  function clearFieldError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function discardRestoredDraft() {
    try {
      window.localStorage.removeItem(DRAFT_AUTOSAVE_KEY);
    } catch { }
    setForm(createEmptyBrandCampaignForm());
    setFundingMode("PREPAID");
    setPerksSummary("");
    setCapPerCreatorTouched(false);
    setFieldErrors({});
    setRestoredDraftAt(null);
    setStep(0);
    toast.info("Local draft cleared.");
  }

  // Restore local draft on create mode (once).
  useEffect(() => {
    if (isAdminMode || mode !== "create" || initial || hasCheckedAutosaveRef.current) return;
    const timer = window.setTimeout(() => {
      if (hasCheckedAutosaveRef.current) return;
      hasCheckedAutosaveRef.current = true;
      try {
        const raw = window.localStorage.getItem(DRAFT_AUTOSAVE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          savedAt?: string;
          form?: Partial<BrandCampaignFormInitial>;
          fundingMode?: "PREPAID" | "UNFUNDED";
          perksSummary?: string;
          capPerCreatorTouched?: boolean;
        };
        if (!parsed?.form) return;
        const hasMeaningfulContent = Boolean(
          parsed.form.title?.trim() ||
          parsed.form.brief?.trim() ||
          parsed.form.coverImageUrl?.trim() ||
          parsed.form.assetsUrl?.trim(),
        );
        if (!hasMeaningfulContent) return;
        setForm((prev) => ({ ...prev, ...parsed.form, id: undefined }));
        if (parsed.fundingMode) setFundingMode(parsed.fundingMode);
        if (typeof parsed.perksSummary === "string") setPerksSummary(parsed.perksSummary);
        if (typeof parsed.capPerCreatorTouched === "boolean") {
          setCapPerCreatorTouched(parsed.capPerCreatorTouched);
        }
        if (parsed.savedAt) setRestoredDraftAt(parsed.savedAt);
      } catch { }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isAdminMode, mode, initial]);

  // Autosave local draft on create mode.
  useEffect(() => {
    if (isAdminMode || mode !== "create" || form.id) return;
    const hasMeaningfulContent = Boolean(
      form.title.trim() ||
      form.brief.trim() ||
      form.coverImageUrl.trim() ||
      form.assetsUrl.trim() ||
      form.budgetEtb.trim(),
    );
    if (!hasMeaningfulContent) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          DRAFT_AUTOSAVE_KEY,
          JSON.stringify({
            savedAt: new Date().toISOString(),
            form,
            fundingMode,
            perksSummary,
            capPerCreatorTouched,
          }),
        );
      } catch { }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [isAdminMode, mode, form, fundingMode, perksSummary, capPerCreatorTouched]);

  const isUnfunded = !isAdminMode && fundingMode === "UNFUNDED";
  const canShowFundingModeSelector =
    !isAdminMode && (hasActiveUnfundedAccess || initial?.fundingMode === "UNFUNDED" || fundingMode === "UNFUNDED");

  useEffect(() => {
    if (isAdminMode) return;
    if (mode === "create") {
      fetch("/api/brand/wallet")
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { balanceSantim?: number } | null) => {
          if (typeof json?.balanceSantim === "number") {
            setWalletBalanceSantim(json.balanceSantim);
          }
        })
        .catch(() => { });
    }

    const passCode =
      typeof window !== "undefined" && mode === "create"
        ? new URLSearchParams(window.location.search).get("pass")?.trim()
        : null;

    if (passCode) {
      fetch("/api/brand/unfunded-pass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: passCode }),
      })
        .then(async (res) => {
          const json = (await res.json().catch(() => null)) as {
            error?: string;
            unfundedCampaignCredits?: number;
            hasActiveAccess?: boolean;
            creditsAdded?: number;
          } | null;
          if (res.ok && json) {
            setHasActiveUnfundedAccess(Boolean(json.hasActiveAccess));
            if (typeof json.unfundedCampaignCredits === "number") {
              setUnfundedCredits(json.unfundedCampaignCredits);
            }
            if (json.hasActiveAccess) {
              setFundingMode("UNFUNDED");
            }
            toast.success(
              `Partner Pass redeemed (+${json.creditsAdded ?? 1} free campaign credit${(json.creditsAdded ?? 1) === 1 ? "" : "s"}).`,
            );
          } else {
            toast.error(json?.error ?? "Could not redeem Partner Pass code.");
          }
          const url = new URL(window.location.href);
          url.searchParams.delete("pass");
          window.history.replaceState({}, "", url.pathname + url.search);
        })
        .catch(() => { });
    } else {
      fetch("/api/brand/unfunded-pass")
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            json: {
              unfundedCampaignCredits?: number;
              hasActiveAccess?: boolean;
            } | null,
          ) => {
            if (json) {
              setHasActiveUnfundedAccess(Boolean(json.hasActiveAccess));
              if (typeof json.unfundedCampaignCredits === "number") {
                setUnfundedCredits(json.unfundedCampaignCredits);
              }
            }
          },
        )
        .catch(() => { });
    }

    if (mode === "edit" && initial?.id && initial.fundingMode === undefined) {
      fetch(`/api/brand/campaigns/${encodeURIComponent(initial.id)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            json: {
              campaign?: {
                fundingMode?: "PREPAID" | "UNFUNDED";
                perksSummary?: string | null;
              };
            } | null,
          ) => {
            if (json?.campaign?.fundingMode) {
              setFundingMode(json.campaign.fundingMode);
            }
            if (typeof json?.campaign?.perksSummary === "string") {
              setPerksSummary(json.campaign.perksSummary);
            }
          },
        )
        .catch(() => { });
    }
  }, [mode, isAdminMode, initial?.id, initial?.fundingMode]);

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

  function buildPayload(options?: { draft?: boolean }) {
    const isDraftSave = Boolean(options?.draft);
    const errors: Record<string, string> = {};

    const title = form.title.trim();
    if (title.length < 3) {
      errors.title = "Campaign title must be at least 3 characters.";
    } else if (title.length > 120) {
      errors.title = "Campaign title must be 120 characters or fewer.";
    }

    const brief = form.brief.trim();
    if (brief.length < 10) {
      errors.brief = "Brief must be at least 10 characters so creators know what to make.";
    }

    let budgetSantim: number | null = 0;
    if (!isUnfunded) {
      if (isDraftSave && !form.budgetEtb.trim()) {
        budgetSantim = 0;
      } else {
        budgetSantim = parseEtbToSantim(form.budgetEtb);
        if (budgetSantim === null || (!isDraftSave && budgetSantim <= 0)) {
          errors.budgetEtb = "Enter a positive ETB campaign budget.";
        }
      }
    }

    let cpmSantim: number | null = null;
    if (!isUnfunded && form.cpmEtb.trim()) {
      try {
        cpmSantim = parsePositiveOptionalEtb(form.cpmEtb, "Pay per 1K views");
      } catch (e) {
        errors.cpmEtb = e instanceof Error ? e.message : "Enter a valid ETB rate.";
      }
    }

    let flatFeeSantim = 0;
    if (!isUnfunded && form.flatFeeEtb.trim()) {
      try {
        flatFeeSantim = parseNonNegativeEtb(form.flatFeeEtb, "Fixed pay per post");
      } catch (e) {
        errors.flatFeeEtb = e instanceof Error ? e.message : "Enter a valid ETB amount.";
      }
    }

    if (!isDraftSave && !isUnfunded && (cpmSantim ?? 0) <= 0 && flatFeeSantim <= 0) {
      errors.cpmEtb = "Set a CPM rate or a fixed pay per post.";
    }

    let minViews = 0;
    if (!isUnfunded) {
      if (isDraftSave && !form.minViews.trim()) {
        minViews = 0;
      } else {
        try {
          minViews = parsePositiveInt(form.minViews, "Minimum views per post");
        } catch (e) {
          errors.minViews = e instanceof Error ? e.message : "Enter a whole number.";
        }
      }
    }

    let capPerPostSantim: number | null = null;
    if (!isUnfunded && form.capPerPostEtb.trim()) {
      try {
        capPerPostSantim = parsePositiveOptionalEtb(form.capPerPostEtb, "Max per post");
      } catch (e) {
        errors.capPerPostEtb = e instanceof Error ? e.message : "Enter a valid ETB cap.";
      }
    }

    let capPerCreatorSantim: number | null = null;
    if (!isUnfunded && form.capPerCreatorEtb.trim()) {
      try {
        capPerCreatorSantim = parsePositiveOptionalEtb(form.capPerCreatorEtb, "Max per creator");
      } catch (e) {
        errors.capPerCreatorEtb = e instanceof Error ? e.message : "Enter a valid ETB cap.";
      }
    }

    let maxSubsPerDay: number | null = null;
    if (form.maxSubsPerDay.trim()) {
      try {
        maxSubsPerDay = parsePositiveInt(form.maxSubsPerDay, "Max clips per day");
      } catch (e) {
        errors.maxSubsPerDay = e instanceof Error ? e.message : "Enter a positive whole number.";
      }
    }

    let endsAtDate: Date;
    if (!form.endsAt) {
      if (isDraftSave) {
        endsAtDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      } else {
        errors.endsAt = "Pick a campaign end date.";
        endsAtDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      }
    } else {
      endsAtDate = new Date(form.endsAt);
      if (Number.isNaN(endsAtDate.getTime()) || endsAtDate.getTime() <= Date.now()) {
        if (isDraftSave) {
          endsAtDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
        } else {
          errors.endsAt = "Campaign end date must be in the future.";
        }
      }
    }

    const trimmedBioLinkUrl = form.bioLinkUrl.trim();
    if (form.requiresBioLink && !isValidHttpsUrl(trimmedBioLinkUrl)) {
      if (!isDraftSave || trimmedBioLinkUrl) {
        errors.bioLinkUrl = "Enter a valid HTTPS URL for the required link in bio.";
      }
    }

    let normalizedReferences: { label: string; url: string }[] = [];
    if (form.references.length > MAX_CAMPAIGN_REFERENCES) {
      errors.references = `You can add up to ${MAX_CAMPAIGN_REFERENCES} reference links.`;
    } else {
      const validRefs: { label: string; url: string }[] = [];
      form.references.forEach((ref, index) => {
        const label = ref.label.trim();
        const url = ref.url.trim();
        if (isDraftSave && !label && !url) return;
        if (!label || label.length > MAX_REFERENCE_LABEL_LENGTH) {
          errors.references = `Reference #${index + 1} needs a label (1–${MAX_REFERENCE_LABEL_LENGTH} chars).`;
          return;
        }
        if (!isValidHttpsUrl(url)) {
          errors.references = `Reference #${index + 1} needs a valid HTTPS URL.`;
          return;
        }
        validRefs.push({ label, url });
      });
      normalizedReferences = validRefs;
    }

    const firstError = Object.entries(errors)[0];
    if (firstError) {
      setFieldErrors(errors);
      const [key, msg] = firstError;
      if (key === "title" || key === "brief") setStep(0);
      else if (key === "minViews" || key === "maxSubsPerDay" || key === "bioLinkUrl" || key === "references") {
        setStep(1);
        if (key !== "minViews") setShowAdvancedRules(true);
      } else {
        setStep(2);
        if (key === "flatFeeEtb" || key === "capPerPostEtb") setShowAdvancedPricing(true);
      }
      throw new Error(msg);
    }

    setFieldErrors({});

    return {
      title,
      brief,
      assetsUrl: form.assetsUrl.trim() || null,
      exampleVideoUrl: form.exampleVideoUrl.trim() || null,
      coverImageUrl: form.coverImageUrl.trim() || null,
      type: form.type,
      moderationMode: form.moderationMode,
      fundingMode,
      perksSummary: isUnfunded ? perksSummary.trim() || null : null,
      budgetSantim: budgetSantim ?? 0,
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
      requiresBioLink: isDraftSave && !isValidHttpsUrl(trimmedBioLinkUrl) ? false : form.requiresBioLink,
      bioLinkUrl:
        form.requiresBioLink && isValidHttpsUrl(trimmedBioLinkUrl) ? trimmedBioLinkUrl : null,
      references: normalizedReferences,
      endsAt: endsAtDate.toISOString(),
      rightsConfirmed: form.rightsConfirmed,
      ...(mode === "create" && !form.id && !isAdminMode && !isUnfunded
        ? { useBrandCredit: useBrandCredit && walletBalanceSantim > 0 && (budgetSantim ?? 0) > 0 }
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
      payload = buildPayload({ draft: !shouldSubmit });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Check campaign fields.");
      return;
    }

    if (shouldSubmit && !payload.rightsConfirmed) {
      const msg = "Please confirm content rights and ownership before submitting for review.";
      setFieldErrors((prev) => ({ ...prev, rightsConfirmed: msg }));
      toast.error(msg);
      setStep(2);
      return;
    }

    isSubmittingRef.current = true;
    setBusyAction(shouldSubmit ? "submit" : "draft");
    try {
      const isNewCampaign = mode === "create" && !form.id;
      const url = isAdminMode
        ? "/api/admin/campaigns"
        : isNewCampaign
          ? "/api/brand/campaigns"
          : `/api/brand/campaigns/${encodeURIComponent(form.id!)}`;
      const method = isAdminMode || isNewCampaign ? "POST" : "PATCH";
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
      if (!isAdminMode && mode === "create" && !form.id) {
        setForm((previous) => ({ ...previous, id: campaignId }));
      }
      if (shouldSubmit && !isAdminMode) {
        const isAlreadyFunded = Boolean(initial?.depositVerified);
        const needsJamiCheckout =
          !isUnfunded &&
          !isAlreadyFunded &&
          (!payload.useBrandCredit || walletBalanceSantim < payload.budgetSantim);
        if (needsJamiCheckout) {
          const checkoutRes = await fetch(
            `/api/brand/campaigns/${encodeURIComponent(campaignId)}/checkout`,
            { method: "POST" },
          );
          const checkoutJson = (await checkoutRes.json().catch(() => ({}))) as {
            error?: string;
            checkoutUrl?: string;
          };
          if (checkoutRes.ok && checkoutJson.checkoutUrl) {
            try {
              window.localStorage.removeItem(DRAFT_AUTOSAVE_KEY);
            } catch { }
            window.location.assign(checkoutJson.checkoutUrl);
            return;
          }
          const message =
            checkoutJson.error ||
            "Could not start online checkout right now. Your draft is saved—try again below.";
          setCheckoutError({ campaignId, message });
          isSubmittingRef.current = false;
          setBusyAction(null);
          toast.error(message);
          return;
        }
        setCheckoutError(null);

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

      try {
        window.localStorage.removeItem(DRAFT_AUTOSAVE_KEY);
      } catch { }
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
          { duration: 5000 },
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

  async function retryOnlineCheckout() {
    if (!checkoutError || retryingCheckout) return;
    setRetryingCheckout(true);
    try {
      const checkoutRes = await fetch(
        `/api/brand/campaigns/${encodeURIComponent(checkoutError.campaignId)}/checkout`,
        { method: "POST" },
      );
      const checkoutJson = (await checkoutRes.json().catch(() => ({}))) as {
        error?: string;
        checkoutUrl?: string;
      };
      if (checkoutRes.ok && checkoutJson.checkoutUrl) {
        window.location.assign(checkoutJson.checkoutUrl);
        return;
      }
      const message =
        checkoutJson.error ||
        "Could not start online checkout right now. Please try again.";
      setCheckoutError({ campaignId: checkoutError.campaignId, message });
      toast.error(message);
    } catch {
      const message = "Network error while starting payment checkout. Please try again.";
      setCheckoutError({ campaignId: checkoutError.campaignId, message });
      toast.error(message);
    } finally {
      setRetryingCheckout(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isAdminMode) {
      if (step === 3) {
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
    return {
      budgetSantim,
      cpmSantim,
      flatSantim,
    };
  }, [form.budgetEtb, form.cpmEtb, form.flatFeeEtb]);

  const selectedTypeMeta = CAMPAIGN_TYPES.find((t) => t.value === form.type) ?? CAMPAIGN_TYPES[0];
  const SelectedTypeIcon = selectedTypeMeta.icon;
  const selectedCategories = splitList(form.categories);
  const selectedLanguages = splitList(form.languages);
  const estimatedViews = estimator.cpmSantim > 0
    ? Math.floor((estimator.budgetSantim * 100) / (100 + Math.max(0, platformFeePercent)) / estimator.cpmSantim * 1000)
    : null;
  const validCoverUrl = form.coverImageUrl.trim().startsWith("https://")
    ? form.coverImageUrl.trim()
    : null;

  const stepReady = useMemo(
    () => [
      form.title.trim().length >= 3 && form.brief.trim().length >= 10,
      (!form.requiresBioLink || isValidHttpsUrl(form.bioLinkUrl.trim())) &&
      form.references.every(
        (r) =>
          (!r.label.trim() && !r.url.trim()) ||
          (Boolean(r.label.trim()) && isValidHttpsUrl(r.url.trim())),
      ),
      isUnfunded
        ? Boolean(form.endsAt && form.rightsConfirmed)
        : Boolean(
          estimator.budgetSantim > 0 &&
          (estimator.cpmSantim > 0 || estimator.flatSantim > 0) &&
          form.endsAt &&
          form.rightsConfirmed,
        ),
      false,
    ],
    [
      form.title,
      form.brief,
      form.requiresBioLink,
      form.bioLinkUrl,
      form.references,
      form.endsAt,
      form.rightsConfirmed,
      isUnfunded,
      estimator.budgetSantim,
      estimator.cpmSantim,
      estimator.flatSantim,
    ],
  );

  return (
    <form onSubmit={handleSubmit} className="min-w-0 space-y-6">
      {restoredDraftAt ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand-dim/40 px-4 py-3 text-sm">
          <p className="text-copy-primary">
            <span className="font-semibold">Restored your local draft</span>{" "}
            <span className="text-copy-secondary">
              (auto-saved {new Date(restoredDraftAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}).
            </span>
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={discardRestoredDraft}
            className="h-8 rounded-xl text-xs font-semibold text-copy-secondary hover:text-copy-primary"
          >
            Start fresh
          </Button>
        </div>
      ) : null}

      {/* Visual Stepper */}
      <nav
        aria-label="Campaign builder steps"
        className="min-w-0 rounded-2xl border border-surface-border bg-surface p-3 sm:p-2"
      >
        {/* Compact zero-overflow stepper on mobile */}
        <div className="space-y-3 sm:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-copy-muted">
                Step {step + 1} of {STEPS.length}
              </p>
              <p className="truncate text-sm font-bold text-copy-primary">
                {STEPS[step].title}
              </p>
            </div>
            <span className="shrink-0 truncate text-xs text-copy-secondary">
              {STEPS[step].subtitle}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STEPS.map((item) => {
              const active = step === item.id;
              const completed = step > item.id || (item.id < 3 && stepReady[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStep(item.id)}
                  aria-current={active ? "step" : undefined}
                  aria-label={`Step ${item.id + 1}: ${item.title}`}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1 rounded-xl font-mono text-xs font-bold transition-all active:scale-[0.98]",
                    active
                      ? "bg-brand text-on-brand shadow-sm"
                      : completed
                        ? "bg-brand-dim text-brand"
                        : "bg-subtle text-copy-secondary",
                  )}
                >
                  {completed && !active ? (
                    <Check className="size-3.5" aria-hidden="true" />
                  ) : (
                    item.id + 1
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full 4-column stepper on tablet and desktop */}
        <div className="hidden gap-2 sm:grid sm:grid-cols-4">
          {STEPS.map((item) => {
            const active = step === item.id;
            const completed = step > item.id || (item.id < 3 && stepReady[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(item.id)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-w-0 items-center gap-3 rounded-xl px-4 py-3 text-left transition-all active:scale-[0.98]",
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
                  {completed && !active ? <Check className="size-4" aria-hidden="true" /> : item.id + 1}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-bold">
                    <span className="truncate">{item.title}</span>
                    {!active && item.id < 3 && stepReady[item.id] ? (
                      <span
                        className="size-1.5 shrink-0 rounded-full bg-brand"
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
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

      {step < 3 ? (
        <div className="flex items-center justify-between rounded-2xl border border-surface-border bg-surface px-4 py-3 lg:hidden">
          <div className="min-w-0">
            <p className="text-sm font-bold text-copy-primary">Live card preview</p>
            <p className="truncate text-xs text-copy-muted">
              {form.title.trim() || "See how creators will discover this"}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobilePreviewOpen((open) => !open)}
            aria-expanded={mobilePreviewOpen}
            className="min-h-10 shrink-0 gap-1.5 rounded-xl"
          >
            <Eye className="size-4" aria-hidden="true" />
            {mobilePreviewOpen ? "Hide" : "Preview"}
          </Button>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(20rem,0.9fr)] lg:items-start">
        <div className="min-w-0 rounded-2xl border border-surface-border bg-surface p-4 sm:p-6">
          {step === 0 ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Format &amp; brief</h2>
              </div>

              {canShowFundingModeSelector && (
                <div className="space-y-2 rounded-2xl border border-surface-border bg-base p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-copy-primary">Campaign Mode</p>
                    {hasActiveUnfundedAccess && (
                      <span className="text-xs font-medium text-brand">
                        {unfundedCredits} Partner Pass {unfundedCredits === 1 ? "credit" : "credits"} available
                      </span>
                    )}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setFundingMode("PREPAID")}
                      className={cn(
                        "rounded-xl border px-3.5 py-2.5 text-left transition-all",
                        fundingMode === "PREPAID"
                          ? "border-brand bg-brand-dim text-copy-primary shadow-sm"
                          : "border-surface-border bg-surface text-copy-secondary hover:border-brand/40",
                      )}
                    >
                      <p className="text-sm font-bold text-copy-primary">Paid (Prepaid)</p>
                      <p className="mt-0.5 text-xs text-copy-secondary">
                        Fund with ETB budget via Brand Credit or JamiDev
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={!hasActiveUnfundedAccess && initial?.fundingMode !== "UNFUNDED"}
                      onClick={() => setFundingMode("UNFUNDED")}
                      className={cn(
                        "rounded-xl border px-3.5 py-2.5 text-left transition-all",
                        fundingMode === "UNFUNDED"
                          ? "border-brand bg-brand-dim text-copy-primary shadow-sm"
                          : "border-surface-border bg-surface text-copy-secondary hover:border-brand/40",
                        !hasActiveUnfundedAccess && initial?.fundingMode !== "UNFUNDED" && "cursor-not-allowed opacity-50",
                      )}
                    >
                      <p className="flex items-center gap-1.5 text-sm font-bold text-copy-primary">
                        <Heart className="size-3.5 text-brand" aria-hidden="true" />
                        Community (Free / Just for Love)
                      </p>
                      <p className="mt-0.5 text-xs text-copy-secondary">
                        No ETB payout · Uses 1 Partner Pass credit on submit
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {adminBrands && (
                <Field label="Brand workspace">
                  <Select
                    required
                    value={adminBrandId || undefined}
                    onValueChange={setAdminBrandId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a brand" />
                    </SelectTrigger>
                    <SelectContent>
                      {adminBrands.map((brand) => (
                        <SelectItem key={brand.id} value={brand.id}>
                          {brand.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}

              {/* Visual Format Cards */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {CAMPAIGN_TYPES.map((option) => {
                  const selected = form.type === option.value;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, type: option.value }))}
                      className={cn(
                        "group relative flex min-w-0 flex-col items-start gap-2.5 rounded-2xl border p-3 text-left transition-all sm:flex-row sm:gap-3.5 sm:p-4",
                        selected
                          ? "border-brand bg-brand-dim shadow-sm"
                          : "border-surface-border bg-base hover:border-brand/40 hover:bg-subtle/60",
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
                        <span
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-xl transition-colors sm:size-10",
                            selected
                              ? "bg-brand text-on-brand"
                              : "bg-subtle text-copy-primary group-hover:bg-brand-dim group-hover:text-brand",
                          )}
                        >
                          <Icon className="size-4 sm:size-5" aria-hidden="true" />
                        </span>
                        {selected && (
                          <Check className="size-4 shrink-0 text-brand sm:hidden" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 w-full flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-bold text-copy-primary sm:text-[1rem] sm:leading-6">
                            {option.label}
                          </p>
                          {selected && (
                            <Check className="hidden size-4 shrink-0 text-brand sm:block" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-4 text-copy-secondary sm:text-xs sm:leading-5">
                          {option.tagline}
                        </p>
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
                  onChange={(e) => {
                    clearFieldError("title");
                    setForm((prev) => ({ ...prev, title: e.target.value }));
                  }}
                  placeholder={formatDefaults.titlePlaceholder}
                  aria-invalid={Boolean(fieldErrors.title)}
                  className={cn(
                    "h-11 rounded-xl bg-base",
                    fieldErrors.title && "border-error focus-visible:ring-error/30",
                  )}
                />
                {fieldErrors.title ? (
                  <p role="alert" className="text-xs font-medium text-error">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </Field>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-copy-primary">Creative brief</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-copy-muted">
                      {selectedTypeMeta.label} templates:
                    </span>
                    {formatDefaults.briefTemplates.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          clearFieldError("brief");
                          setForm((prev) => ({ ...prev, brief: tpl.text }));
                        }}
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
                  onChange={(e) => {
                    clearFieldError("brief");
                    setForm((prev) => ({ ...prev, brief: e.target.value }));
                  }}
                  placeholder={formatDefaults.briefPlaceholder}
                  aria-invalid={Boolean(fieldErrors.brief)}
                  className={cn(
                    "rounded-xl bg-base",
                    fieldErrors.brief && "border-error focus-visible:ring-error/30",
                  )}
                />
                {fieldErrors.brief ? (
                  <p role="alert" className="text-xs font-medium text-error">
                    {fieldErrors.brief}
                  </p>
                ) : null}
              </div>

              {/* Compact media section: Cover bar + Brand assets & Example video */}
              <section className="space-y-3 rounded-2xl border border-surface-border bg-base/60 p-4">
                <div className="space-y-2">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingCover(true);
                    }}
                    onDragLeave={() => setIsDraggingCover(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingCover(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file && uploadingField === null) {
                        void handleBlobUpload("cover", file);
                      }
                    }}
                    className={cn(
                      "flex min-h-14 flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2 transition-colors",
                      isDraggingCover
                        ? "border-dashed border-brand bg-brand-dim/40"
                        : "border-surface-border bg-surface",
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {form.coverImageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={form.coverImageUrl}
                          alt="Cover preview"
                          className="h-10 w-16 shrink-0 rounded-lg border border-surface-border object-cover"
                        />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-dim text-brand">
                          {uploadingField === "cover" ? (
                            <Loading size="xs" aria-hidden="true" />
                          ) : (
                            <ImageIcon className="size-4" aria-hidden="true" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-copy-primary">
                          Cover image{" "}
                          <span className="font-normal text-copy-muted">(optional)</span>
                        </p>
                        <p className="truncate text-xs text-copy-muted">
                          {uploadingField === "cover"
                            ? "Uploading…"
                            : form.coverImageUrl
                              ? "Ready · shown on Discover cards"
                              : "Drop an image here or upload · 16:9 recommended"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowCoverUrlInput((prev) => !prev)}
                        className="h-8 rounded-lg px-2.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-dim/50"
                      >
                        {showCoverUrlInput ? "Hide URL" : "Paste URL"}
                      </button>
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-surface-border bg-base px-2.5 text-xs font-semibold text-copy-primary transition-colors hover:bg-subtle">
                        <Upload className="size-3.5" aria-hidden="true" />
                        <span>{form.coverImageUrl ? "Replace" : "Upload"}</span>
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
                      {form.coverImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, coverImageUrl: "" }))}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-surface-border bg-base text-copy-secondary transition-colors hover:bg-subtle hover:text-copy-primary"
                          aria-label="Remove cover image"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {showCoverUrlInput ? (
                    <Input
                      type="url"
                      value={form.coverImageUrl}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                      }
                      placeholder="https://example.com/your-cover.jpg"
                      className="h-10 rounded-xl bg-surface text-sm"
                    />
                  ) : null}
                </div>

                <div className="grid gap-4 border-t border-border-subtle pt-3 sm:grid-cols-2">
                  <Field label="Brand assets" hint="Logo, raw clips, or sound pack">
                    <div className="flex items-center gap-2">
                      <Input
                        type="url"
                        value={form.assetsUrl}
                        onChange={(e) => setForm((prev) => ({ ...prev, assetsUrl: e.target.value }))}
                        placeholder="Drive, Dropbox, or file link"
                        className="h-10 min-w-0 flex-1 rounded-xl bg-surface"
                      />
                      <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3 text-xs font-semibold text-copy-primary transition-colors hover:bg-subtle">
                        {uploadingField === "assets" ? (
                          <Loading size="xs" aria-hidden="true" />
                        ) : (
                          <Upload className="size-3.5" aria-hidden="true" />
                        )}
                        <span>{uploadingField === "assets" ? "…" : "Upload"}</span>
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

                  <Field label="Example video (optional)" hint="Show creators the style you want">
                    <Input
                      type="url"
                      value={form.exampleVideoUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, exampleVideoUrl: e.target.value }))}
                      placeholder="TikTok, Instagram, or YouTube link"
                      className="h-10 rounded-xl bg-surface"
                    />
                  </Field>
                </div>
              </section>
            </div>
          ) : null}

          {step === 3 ? (
            <section className="space-y-6">
              <header>
                <h2 className="text-lg font-bold text-copy-primary">Review &amp; launch</h2>
              </header>
              {checkoutError ? (
                <section
                  role="alert"
                  className="flex flex-col gap-4 rounded-2xl border border-error/30 bg-error/8 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-error">Payment checkout did not start</h3>
                    <p className="text-xs leading-relaxed text-copy-secondary">
                      {checkoutError.message}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                    <Button
                      type="button"
                      disabled={retryingCheckout}
                      onClick={() => void retryOnlineCheckout()}
                      className="h-10 rounded-full bg-brand px-4 text-xs font-bold text-on-brand hover:bg-brand-hover"
                    >
                      {retryingCheckout ? (
                        <>
                          <Loading size="sm" aria-hidden="true" />
                          Redirecting…
                        </>
                      ) : (
                        "Pay Online (Telebirr / M-PESA / CBE)"
                      )}
                    </Button>
                    <Link
                      href={`/brand/campaigns/${checkoutError.campaignId}`}
                      className="inline-flex h-10 items-center justify-center rounded-full border border-surface-border bg-surface px-4 text-xs font-semibold text-copy-primary transition-colors hover:bg-subtle"
                    >
                      View saved draft
                    </Link>
                  </div>
                </section>
              ) : null}
              {/* Campaign overview is grouped into the same three review sections shown in the reference flow. */}
              <section className="min-w-0 space-y-5 rounded-2xl border border-surface-border bg-base p-4 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-copy-primary sm:text-lg">Campaign details</h3>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setStep(0)}><Pencil className="size-4" aria-hidden="true" />Edit</Button>
                </header>
                <section className="flex min-w-0 items-center gap-3 sm:gap-4">
                  {validCoverUrl ? <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={validCoverUrl} alt="Campaign cover" className="size-16 shrink-0 rounded-xl object-cover sm:size-20" />
                  </> : <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-brand-dim text-brand sm:size-20"><SelectedTypeIcon className="size-8 sm:size-9" aria-hidden="true" /></span>}
                  <section className="min-w-0 flex-1">
                    <h4 className="break-words text-base font-semibold text-copy-primary sm:truncate sm:text-lg">{form.title || "Untitled campaign"}</h4>
                    <ul className="mt-2 flex flex-wrap gap-2 text-xs text-copy-secondary">
                      <li className="rounded-md bg-subtle px-2 py-1">{selectedTypeMeta.label}</li>
                      <li className="rounded-md bg-subtle px-2 py-1">Public</li>
                      <li className="rounded-md bg-subtle px-2 py-1">{form.moderationMode === "AUTO" ? "Auto-approve clips" : "Manual clip review"}</li>
                    </ul>
                  </section>
                </section>
              </section>

              <section className="min-w-0 space-y-5 rounded-2xl border border-surface-border bg-base p-4 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-copy-primary sm:text-lg">Pricing &amp; reach</h3>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setStep(2)}><Pencil className="size-4" aria-hidden="true" />Edit</Button>
                </header>
                <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <section className="min-w-0 rounded-xl bg-subtle p-3">
                    <dt className="text-xs text-copy-muted">Total budget</dt>
                    <dd className="mt-1 break-words text-lg font-bold tabular-nums text-copy-primary sm:text-xl">
                      {isUnfunded ? "0 ETB (Free)" : formatEtb(estimator.budgetSantim)}
                    </dd>
                    <dd className="text-xs text-copy-muted">
                      {isUnfunded ? "Partner Pass · Just for Love" : "Campaign funding"}
                    </dd>
                  </section>
                  <section className="min-w-0 rounded-xl bg-subtle p-3">
                    <dt className="text-xs text-copy-muted">CPM</dt>
                    <dd className="mt-1 break-words text-lg font-bold tabular-nums text-copy-primary sm:text-xl">
                      {isUnfunded ? "—" : estimator.cpmSantim ? formatEtb(estimator.cpmSantim) : "—"}
                    </dd>
                    <dd className="text-xs text-copy-muted">per 1K views</dd>
                  </section>
                  <section className="min-w-0 rounded-xl bg-subtle p-3">
                    <dt className="text-xs text-copy-muted">Max per post</dt>
                    <dd className="mt-1 break-words text-lg font-bold tabular-nums text-copy-primary sm:text-xl">
                      {isUnfunded ? "—" : form.capPerPostEtb ? formatEtb(parseEtbToSantim(form.capPerPostEtb) ?? 0) : "No cap"}
                    </dd>
                    <dd className="text-xs text-copy-muted">per video</dd>
                  </section>
                  <section className="min-w-0 rounded-xl bg-subtle p-3">
                    <dt className="text-xs text-copy-muted">Expected views</dt>
                    <dd className="mt-1 break-words text-lg font-bold tabular-nums text-copy-primary sm:text-xl">
                      {isUnfunded || estimatedViews === null ? "—" : `~${new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(estimatedViews)}`}
                    </dd>
                    <dd className="text-xs text-copy-muted">estimated at this CPM</dd>
                  </section>
                </dl>
                {isUnfunded && perksSummary.trim() ? (
                  <p className="text-xs text-copy-secondary">
                    <span className="font-semibold text-copy-primary">Creator perks:</span> {perksSummary.trim()}
                  </p>
                ) : null}
                <dl className="grid gap-3 border-t border-border-subtle pt-3 text-sm sm:grid-cols-2">
                  <section>
                    <dt className="text-copy-muted">Platforms</dt>
                    <dd className="mt-1 flex flex-wrap gap-2">
                      {(form.platforms.length > 0 ? form.platforms : (["TIKTOK", "INSTAGRAM", "YOUTUBE"] as SocialPlatform[])).map((platform) => {
                        const label = PLATFORMS.find((x) => x.value === platform)?.label ?? platform;
                        return (
                          <span
                            key={platform}
                            title={label}
                            aria-label={label}
                            className="grid size-8 place-items-center rounded-lg border border-border-subtle bg-subtle text-copy-primary"
                          >
                            <PlatformIcon platform={platform} />
                          </span>
                        );
                      })}
                    </dd>
                  </section>
                  <p><dt className="text-copy-muted">Dates</dt><dd className="mt-1 font-medium">Live on approval until {form.endsAt ? new Date(form.endsAt).toLocaleDateString() : "Not set"}</dd></p>
                  {!isUnfunded ? (
                    <section className="sm:col-span-2"><dt className="text-copy-muted">Advanced controls</dt><dd className="mt-1 font-medium">{form.capPerCreatorEtb ? `Max ${formatEtb(parseEtbToSantim(form.capPerCreatorEtb) ?? 0)} per creator` : "No per-creator limit"}, paid from {Number(form.minViews || 0).toLocaleString("en-ET")} views{form.maxSubsPerDay ? `, ${form.maxSubsPerDay} posts a day per account` : ""}</dd></section>
                  ) : form.maxSubsPerDay ? (
                    <section className="sm:col-span-2"><dt className="text-copy-muted">Submission limit</dt><dd className="mt-1 font-medium">{form.maxSubsPerDay} posts a day per account</dd></section>
                  ) : null}
                </dl>
              </section>

              <section className="min-w-0 space-y-5 rounded-2xl border border-surface-border bg-base p-4 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-copy-primary sm:text-lg">Brief &amp; assets</h3>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setStep(0)}><Pencil className="size-4" aria-hidden="true" />Edit</Button>
                </header>
                <p className="break-words whitespace-pre-wrap text-sm leading-6 text-copy-secondary">{form.brief || "Your campaign brief appears here."}</p>
                <section className="grid gap-3 border-t border-border-subtle pt-3 sm:grid-cols-2">
                  <section className="min-w-0 rounded-xl bg-brand-dim/40 p-3">
                    <h4 className="text-sm font-semibold text-copy-primary">Do</h4>
                    {splitRuleLinesSafe(form.dosRules).length ? <ol className="mt-2 list-inside list-decimal space-y-1 break-words text-sm text-copy-secondary">{splitRuleLinesSafe(form.dosRules).map((rule, index) => <li key={`${index}-${rule}`}>{rule}</li>)}</ol> : <p className="mt-2 text-sm text-copy-muted">No extra instructions</p>}
                  </section>
                  <section className="min-w-0 rounded-xl bg-state-error/10 p-3">
                    <h4 className="text-sm font-semibold text-copy-primary">Don’t</h4>
                    {splitRuleLinesSafe(form.dontsRules).length ? <ol className="mt-2 list-inside list-decimal space-y-1 break-words text-sm text-copy-secondary">{splitRuleLinesSafe(form.dontsRules).map((rule, index) => <li key={`${index}-${rule}`}>{rule}</li>)}</ol> : <p className="mt-2 text-sm text-copy-muted">No restrictions added</p>}
                  </section>
                </section>
                <section className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border-subtle pt-3 text-sm">
                  {form.assetsUrl ? <a href={form.assetsUrl} target="_blank" rel="noreferrer" className="break-all font-medium text-brand underline">Brand assets</a> : null}
                  {form.exampleVideoUrl ? <a href={form.exampleVideoUrl} target="_blank" rel="noreferrer" className="break-all font-medium text-brand underline">Example video</a> : null}
                  {form.references.map((reference) => <a key={reference.url} href={reference.url} target="_blank" rel="noreferrer" className="break-words font-medium text-brand underline">{reference.label}</a>)}
                  {form.requiresBioLink ? <p className="basis-full"><span className="text-copy-muted">Link in bio: </span><a href={form.bioLinkUrl} target="_blank" rel="noreferrer" className="break-all font-medium text-brand underline">{form.bioLinkUrl}</a></p> : null}
                </section>
              </section>
            </section>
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

              <div className="grid gap-4 lg:grid-cols-2">
                <RuleListEditor
                  label="Do"
                  tone="do"
                  value={form.dosRules}
                  onChange={(next) => setForm((prev) => ({ ...prev, dosRules: next }))}
                  placeholder="Tag @yourchannel in caption"
                  suggestions={formatDefaults.doSuggestions}
                />
                <RuleListEditor
                  label="Don't"
                  tone="dont"
                  value={form.dontsRules}
                  onChange={(next) => setForm((prev) => ({ ...prev, dontsRules: next }))}
                  placeholder="No unverified product claims"
                  suggestions={formatDefaults.dontSuggestions}
                />
              </div>

              {/* Balanced 2-column row: Min views + Max clips / day */}
              <div className={cn("grid gap-4", !isUnfunded && "sm:grid-cols-2")}>
                {!isUnfunded ? (
                  <div className="space-y-2">
                    <Field label="Min views per post" hint="Clips must reach this to qualify">
                      <Input
                        required
                        inputMode="numeric"
                        value={form.minViews}
                        onChange={(e) => {
                          clearFieldError("minViews");
                          setForm((prev) => ({ ...prev, minViews: e.target.value }));
                        }}
                        placeholder="1000"
                        aria-invalid={Boolean(fieldErrors.minViews)}
                        className={cn(
                          "h-10 rounded-xl bg-base font-mono",
                          fieldErrors.minViews && "border-error focus-visible:ring-error/30",
                        )}
                      />
                    </Field>
                    {fieldErrors.minViews ? (
                      <p role="alert" className="text-xs font-medium text-error">
                        {fieldErrors.minViews}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-1.5">
                      {VIEW_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            clearFieldError("minViews");
                            setForm((prev) => ({ ...prev, minViews: preset }));
                          }}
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
                ) : null}

                <div>
                  <Field label="Max clips / day" hint="Per creator (leave empty for no limit)">
                    <Input
                      inputMode="numeric"
                      value={form.maxSubsPerDay}
                      onChange={(e) => {
                        clearFieldError("maxSubsPerDay");
                        setForm((prev) => ({ ...prev, maxSubsPerDay: e.target.value }));
                      }}
                      placeholder="3"
                      className="h-10 rounded-xl bg-base font-mono"
                    />
                  </Field>
                  {fieldErrors.maxSubsPerDay ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-error">
                      {fieldErrors.maxSubsPerDay}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Progressive disclosure: Bio link & Reference links */}
              <div className="overflow-hidden rounded-2xl border border-surface-border bg-base/60">
                <button
                  type="button"
                  onClick={() => setShowAdvancedRules((prev) => !prev)}
                  aria-expanded={showAdvancedRules}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-subtle/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-copy-primary">
                      Bio link &amp; reference links
                    </p>
                    <p className="truncate text-xs text-copy-muted">
                      {form.requiresBioLink ? "Bio link required" : "No bio link required"}
                      {form.references.length > 0 ? ` · ${form.references.length} reference link${form.references.length === 1 ? "" : "s"}` : " · Optional references"}
                    </p>
                  </div>
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-copy-muted transition-transform",
                      showAdvancedRules && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </button>

                {showAdvancedRules ? (
                  <div className="space-y-4 border-t border-surface-border p-4">
                    {/* Link in bio */}
                    <div className="space-y-3">
                      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-surface-border bg-surface p-3 text-sm">
                        <input
                          type="checkbox"
                          checked={form.requiresBioLink}
                          onChange={(e) => {
                            clearFieldError("bioLinkUrl");
                            setForm((prev) => ({
                              ...prev,
                              requiresBioLink: e.target.checked,
                              bioLinkUrl: e.target.checked ? prev.bioLinkUrl : "",
                            }));
                          }}
                          className="mt-0.5 size-4 rounded border-surface-border text-brand"
                        />
                        <div className="space-y-0.5">
                          <span className="font-semibold text-copy-primary">
                            Ask creators to add a link in bio
                          </span>
                          <span className="block text-xs text-copy-muted">
                            Shown clearly before creators submit their video.
                          </span>
                        </div>
                      </label>

                      {form.requiresBioLink ? (
                        <Field
                          label="Required bio link URL"
                          hint="Must be an HTTPS website or app download link."
                        >
                          <Input
                            type="url"
                            required
                            maxLength={MAX_REFERENCE_URL_LENGTH}
                            value={form.bioLinkUrl}
                            onChange={(e) => {
                              clearFieldError("bioLinkUrl");
                              setForm((prev) => ({ ...prev, bioLinkUrl: e.target.value }));
                            }}
                            placeholder="https://yourbrand.com/download"
                            className="h-10 rounded-xl bg-surface"
                          />
                          {fieldErrors.bioLinkUrl ? (
                            <p role="alert" className="mt-1 text-xs font-medium text-error">
                              {fieldErrors.bioLinkUrl}
                            </p>
                          ) : null}
                        </Field>
                      ) : null}
                    </div>

                    {/* Reference materials */}
                    <div className="space-y-3 border-t border-border-subtle pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-copy-muted">
                          <Link2 className="size-3.5 text-brand" aria-hidden="true" />
                          Reference materials ({form.references.length}/{MAX_CAMPAIGN_REFERENCES})
                        </p>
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
                      {fieldErrors.references ? (
                        <p role="alert" className="text-xs font-medium text-error">
                          {fieldErrors.references}
                        </p>
                      ) : null}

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
              </div>

            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Set your budget and launch</h2>

              </div>

              {/* Primary pricing row: Budget | CPM | Campaign ends */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Field
                    label="Campaign budget (ETB)"
                    hint={isUnfunded ? "Disabled for free campaign" : "Total pool for payouts"}
                  >
                    <Input
                      required={!isUnfunded}
                      disabled={isUnfunded}
                      readOnly={isUnfunded}
                      inputMode="decimal"
                      value={isUnfunded ? "0" : form.budgetEtb}
                      onChange={(e) => {
                        clearFieldError("budgetEtb");
                        const nextBudget = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          budgetEtb: nextBudget,
                          ...(!capPerCreatorTouched
                            ? { capPerCreatorEtb: defaultCreatorCapEtb(nextBudget) }
                            : {}),
                        }));
                      }}
                      placeholder={isUnfunded ? "0 (Free)" : "50000"}
                      aria-invalid={Boolean(fieldErrors.budgetEtb)}
                      className={cn(
                        "h-11 rounded-xl bg-base font-mono disabled:cursor-not-allowed disabled:opacity-55",
                        fieldErrors.budgetEtb && "border-error focus-visible:ring-error/30",
                      )}
                    />
                  </Field>
                  {fieldErrors.budgetEtb ? (
                    <p role="alert" className="text-xs font-medium text-error">
                      {fieldErrors.budgetEtb}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-1">
                    {BUDGET_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isUnfunded}
                        onClick={() => {
                          clearFieldError("budgetEtb");
                          setForm((prev) => ({
                            ...prev,
                            budgetEtb: preset,
                            ...(!capPerCreatorTouched
                              ? { capPerCreatorEtb: defaultCreatorCapEtb(preset) }
                              : {}),
                          }));
                        }}
                        className={cn(
                          "rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                          !isUnfunded && form.budgetEtb === preset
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
                  <Field
                    label="Pay per 1,000 views (ETB)"
                    hint={isUnfunded ? "Disabled for free campaign" : "Often 80–180 ETB"}
                  >
                    <Input
                      disabled={isUnfunded}
                      readOnly={isUnfunded}
                      inputMode="decimal"
                      value={isUnfunded ? "" : form.cpmEtb}
                      onChange={(e) => {
                        clearFieldError("cpmEtb");
                        setForm((prev) => ({ ...prev, cpmEtb: e.target.value }));
                      }}
                      placeholder={isUnfunded ? "Not required" : "120"}
                      aria-invalid={Boolean(fieldErrors.cpmEtb)}
                      className={cn(
                        "h-11 rounded-xl bg-base font-mono disabled:cursor-not-allowed disabled:opacity-55",
                        fieldErrors.cpmEtb && "border-error focus-visible:ring-error/30",
                      )}
                    />
                  </Field>
                  {fieldErrors.cpmEtb ? (
                    <p role="alert" className="text-xs font-medium text-error">
                      {fieldErrors.cpmEtb}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-1">
                    {CPM_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isUnfunded}
                        onClick={() => {
                          clearFieldError("cpmEtb");
                          setForm((prev) => ({ ...prev, cpmEtb: preset }));
                        }}
                        className={cn(
                          "rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                          !isUnfunded && form.cpmEtb === preset
                            ? "border-brand bg-brand-dim text-brand"
                            : "border-surface-border bg-base text-copy-muted hover:text-copy-primary",
                        )}
                      >
                        {preset} ETB
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Field label="Campaign ends" hint="Last day to submit">
                    <Input
                      required
                      type="datetime-local"
                      value={form.endsAt}
                      onChange={(e) => {
                        clearFieldError("endsAt");
                        setForm((prev) => ({ ...prev, endsAt: e.target.value }));
                      }}
                      aria-invalid={Boolean(fieldErrors.endsAt)}
                      className={cn(
                        "h-11 w-full min-w-0 max-w-full rounded-xl bg-base font-mono",
                        fieldErrors.endsAt && "border-error focus-visible:ring-error/30",
                      )}
                    />
                  </Field>
                  {fieldErrors.endsAt ? (
                    <p role="alert" className="text-xs font-medium text-error">
                      {fieldErrors.endsAt}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-1">
                    {([7, 14, 30] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => {
                          clearFieldError("endsAt");
                          setForm((prev) => ({ ...prev, endsAt: formatDateTimeLocal(days) }));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-base px-2 py-0.5 text-[11px] font-semibold text-copy-muted hover:text-copy-primary"
                      >
                        <Calendar className="size-3" aria-hidden="true" />
                        +{days}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Subtle inline budget math line (no overpromised engagement stats) */}
              {!isUnfunded && estimatedViews !== null && estimatedViews > 0 ? (
                <p className="text-xs text-copy-secondary">
                  At this rate, your budget covers up to{" "}
                  <span className="font-mono font-semibold tabular-nums text-copy-primary">
                    ~{new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(estimatedViews)}
                  </span>{" "}
                  paid views
                  {platformFeePercent > 0 ? ` (includes ${platformFeePercent}% platform fee)` : ""}.
                </p>
              ) : null}

              {!isUnfunded && mode === "create" && !isAdminMode && walletBalanceSantim > 0 && (() => {
                const currentBudgetSantim = parseEtbToSantim(form.budgetEtb) ?? 0;
                const canUseCredit = currentBudgetSantim > 0 && walletBalanceSantim > 0;
                const creditAppliedSantim = Math.min(walletBalanceSantim, currentBudgetSantim);
                const remainingSantim = Math.max(0, currentBudgetSantim - creditAppliedSantim);
                return (
                  <label
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
                      canUseCredit
                        ? useBrandCredit
                          ? "border-brand bg-brand-dim/20 text-copy-primary"
                          : "border-surface-border bg-base text-copy-secondary hover:bg-subtle cursor-pointer"
                        : "border-surface-border bg-subtle/50 text-copy-muted cursor-not-allowed",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-brand"
                      disabled={!canUseCredit}
                      checked={canUseCredit && useBrandCredit}
                      onChange={(e) => setUseBrandCredit(e.target.checked)}
                    />
                    <span>
                      <strong className="block font-semibold text-copy-primary">
                        Apply Brand Credit ({formatEtb(walletBalanceSantim)} available)
                      </strong>
                      {!canUseCredit
                        ? "Enter a campaign budget above 0 ETB to apply Brand Credit."
                        : remainingSantim === 0
                          ? "Covers 100% of this campaign budget."
                          : `Applies ${formatEtb(creditAppliedSantim)} credit; pay remaining ${formatEtb(remainingSantim)} via JamiDev checkout.`}
                    </span>
                  </label>
                );
              })()}

              {!isUnfunded ? (
                <div className="overflow-hidden rounded-2xl border border-surface-border bg-base/60">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedPricing((prev) => !prev)}
                    aria-expanded={showAdvancedPricing}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-subtle/60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-copy-primary">
                        Advanced payout controls
                      </p>
                      <p className="truncate text-xs text-copy-muted">
                        {form.capPerCreatorEtb ? `Max ${form.capPerCreatorEtb} ETB/creator` : "Auto 20% creator cap"}
                        {form.capPerPostEtb ? ` · Max ${form.capPerPostEtb} ETB/post` : " · No per-post cap"}
                        {form.flatFeeEtb && form.flatFeeEtb !== "0" ? ` · ${form.flatFeeEtb} ETB flat fee` : ""}
                      </p>
                    </div>
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-copy-muted transition-transform",
                        showAdvancedPricing && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {showAdvancedPricing ? (
                    <div className="grid gap-4 border-t border-surface-border p-4 sm:grid-cols-3">
                      <Field label="Fixed pay per post (ETB)" hint="Optional flat bonus per approved post">
                        <Input
                          inputMode="decimal"
                          value={form.flatFeeEtb}
                          onChange={(e) => {
                            clearFieldError("flatFeeEtb");
                            setForm((prev) => ({ ...prev, flatFeeEtb: e.target.value }));
                          }}
                          placeholder="0"
                          className="h-10 rounded-xl bg-surface font-mono"
                        />
                        {fieldErrors.flatFeeEtb ? (
                          <p role="alert" className="mt-1 text-xs font-medium text-error">
                            {fieldErrors.flatFeeEtb}
                          </p>
                        ) : null}
                      </Field>

                      <Field label="Maximum per post (ETB)" hint="Optional cap per single video">
                        <Input
                          inputMode="decimal"
                          value={form.capPerPostEtb}
                          onChange={(e) => {
                            clearFieldError("capPerPostEtb");
                            setForm((prev) => ({ ...prev, capPerPostEtb: e.target.value }));
                          }}
                          placeholder="5000"
                          className="h-10 rounded-xl bg-surface font-mono"
                        />
                        {fieldErrors.capPerPostEtb ? (
                          <p role="alert" className="mt-1 text-xs font-medium text-error">
                            {fieldErrors.capPerPostEtb}
                          </p>
                        ) : null}
                      </Field>

                      <Field
                        label="Maximum per creator (ETB)"
                        hint="Defaults to 20% of budget (max 50%)"
                      >
                        <Input
                          required
                          inputMode="decimal"
                          value={form.capPerCreatorEtb}
                          onChange={(e) => {
                            clearFieldError("capPerCreatorEtb");
                            setCapPerCreatorTouched(true);
                            setForm((prev) => ({ ...prev, capPerCreatorEtb: e.target.value }));
                          }}
                          placeholder="2000"
                          className="h-10 rounded-xl bg-surface font-mono"
                        />
                        {fieldErrors.capPerCreatorEtb ? (
                          <p role="alert" className="mt-1 text-xs font-medium text-error">
                            {fieldErrors.capPerCreatorEtb}
                          </p>
                        ) : null}
                      </Field>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {isUnfunded ? (
                <Field
                  label="Creator perks & shoutouts"
                >
                  <Textarea
                    rows={3}
                    maxLength={500}
                    value={perksSummary}
                    onChange={(e) => setPerksSummary(e.target.value)}
                    placeholder="e.g. Featured repost on our main channel, product gift box, or VIP event invite"
                    className="rounded-xl bg-base"
                  />
                </Field>
              ) : null}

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

              <div
                className={cn(
                  "rounded-2xl border p-4",
                  fieldErrors.rightsConfirmed
                    ? "border-error bg-error/[0.04]"
                    : "border-surface-border bg-base",
                )}
              >
                <h3 className="text-sm font-bold text-copy-primary">Confirm you can share these assets</h3>
                <label className="mt-2.5 flex cursor-pointer items-start gap-3 text-xs leading-5 text-copy-secondary">
                  <input
                    type="checkbox"
                    checked={form.rightsConfirmed}
                    onChange={(e) => {
                      clearFieldError("rightsConfirmed");
                      setForm((prev) => ({ ...prev, rightsConfirmed: e.target.checked }));
                    }}
                    className="mt-0.5 size-4 rounded border-surface-border accent-brand"
                  />
                  <span>
                    I confirm we own or have permission to use all campaign files, music, and logos,
                    and allow creators to edit and post campaign content on social media.
                  </span>
                </label>
                {fieldErrors.rightsConfirmed ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-error">
                    {fieldErrors.rightsConfirmed}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex items-center justify-between gap-2 border-t border-border-subtle pt-5">
            <div className="flex items-center gap-2">
              <Button
                asChild
                variant="outline"
                className="size-11 shrink-0 rounded-xl p-0 sm:h-11 sm:w-auto sm:px-4"
              >
                <Link
                  href={
                    isAdminMode
                      ? "/admin/campaigns"
                      : mode === "edit" && form.id
                        ? `/brand/campaigns/${form.id}`
                        : "/brand/campaigns"
                  }
                  aria-label="Cancel"
                  title="Cancel"
                >
                  <X className="size-4 sm:hidden" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Cancel</span>
                </Link>
              </Button>
              {step > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2 | 3)}
                  aria-label="Back"
                  title="Back"
                  className="size-11 shrink-0 rounded-xl p-0 sm:h-11 sm:w-auto sm:px-4"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Back</span>
                </Button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {!isAdminMode && (
                <Button
                  type="submit"
                  variant="outline"
                  disabled={busyAction !== null}
                  aria-label="Save draft"
                  title="Save draft"
                  className="size-11 shrink-0 rounded-xl p-0 sm:h-11 sm:w-auto sm:px-4"
                >
                  {busyAction === "draft" ? (
                    <Loading size="sm" aria-hidden="true" />
                  ) : (
                    <Save className="size-4" aria-hidden="true" />
                  )}
                  <span className="sr-only sm:not-sr-only">Save draft</span>
                </Button>
              )}

              {step < 3 ? (
                <Button
                  type="button"
                  aria-label="Continue"
                  title="Continue"
                  onClick={() => {
                    try {
                      if (step === 0) {
                        const nextErrors: Record<string, string> = {};
                        if (form.title.trim().length < 3) {
                          nextErrors.title = "Campaign title must be at least 3 characters.";
                        }
                        if (form.brief.trim().length < 10) {
                          nextErrors.brief = "Brief must be at least 10 characters so creators know what to make.";
                        }
                        if (Object.keys(nextErrors).length > 0) {
                          setFieldErrors((prev) => ({ ...prev, ...nextErrors }));
                          throw new Error(Object.values(nextErrors)[0]);
                        }
                        clearFieldError("title");
                        clearFieldError("brief");
                      } else if (step === 1) {
                        splitRuleLines(form.dosRules, "Do");
                        splitRuleLines(form.dontsRules, "Don’t");
                        if (form.requiresBioLink && !isValidHttpsUrl(form.bioLinkUrl.trim())) {
                          setShowAdvancedRules(true);
                          const msg = "Bio link URL must be a valid https:// address.";
                          setFieldErrors((prev) => ({ ...prev, bioLinkUrl: msg }));
                          throw new Error(msg);
                        }
                      } else if (step === 2) {
                        buildPayload();
                      }
                      setStep((s) => (s + 1) as 0 | 1 | 2 | 3);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Check required fields before continuing.");
                    }
                  }}
                  className="size-11 shrink-0 rounded-xl bg-brand p-0 text-on-brand hover:bg-brand-hover sm:h-11 sm:w-auto sm:px-4"
                >
                  <span className="sr-only sm:not-sr-only">Continue</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void saveCampaign(true)}
                  aria-label={
                    isUnfunded
                      ? "Submit for review"
                      : mode === "create" && !isAdminMode
                        ? useBrandCredit && walletBalanceSantim >= estimator.budgetSantim
                          ? submitLabel
                          : useBrandCredit && walletBalanceSantim > 0
                            ? "Apply credit & pay remainder"
                            : "Pay & submit for review"
                        : submitLabel
                  }
                  title={
                    isUnfunded
                      ? "Submit for review"
                      : mode === "create" && !isAdminMode
                        ? useBrandCredit && walletBalanceSantim >= estimator.budgetSantim
                          ? submitLabel
                          : useBrandCredit && walletBalanceSantim > 0
                            ? "Apply credit & pay remainder"
                            : "Pay & submit for review"
                        : submitLabel
                  }
                  className="size-11 shrink-0 rounded-xl bg-brand p-0 text-on-brand hover:bg-brand-hover sm:h-11 sm:w-auto sm:px-4"
                >
                  {busyAction === "submit" ? (
                    <Loading size="sm" aria-hidden="true" />
                  ) : (
                    <Send className="size-4" aria-hidden="true" />
                  )}
                  <span className="sr-only sm:not-sr-only">
                    {isUnfunded
                      ? "Submit for review"
                      : mode === "create" && !isAdminMode
                        ? useBrandCredit && walletBalanceSantim >= estimator.budgetSantim
                          ? submitLabel
                          : useBrandCredit && walletBalanceSantim > 0
                            ? "Apply credit & pay remainder"
                            : "Pay & submit for review"
                        : submitLabel}
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Visual Live Card Preview + Budget Split */}
        <aside className={cn("min-w-0 space-y-6 lg:sticky lg:top-6", step < 3 && !mobilePreviewOpen && "hidden lg:block")}>
          {step < 3 ? (
            <>
              <header className="space-y-1">
                <h2 className="text-base font-bold text-copy-primary">Live card preview</h2>
              </header>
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
                    <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0F3D3E] to-[#0A0F14] text-[#F6F1E9]/90">
                      <SelectedTypeIcon className="size-8" aria-hidden="true" />
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/70">
                        <ImageIcon className="size-3" aria-hidden="true" />
                        Add a cover image
                      </span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                      {form.type}
                    </span>
                    <span className="rounded-full bg-[#EADCC8]/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F3D3E]">
                      Live preview
                    </span>
                  </div>
                </div>

                <div className="space-y-4 p-4 sm:p-6">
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

                  {isUnfunded ? (
                    <div className="space-y-2 border-t border-border-subtle pt-3">
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-dim px-3 py-1 text-xs font-semibold text-brand">
                        <Heart className="size-3.5" aria-hidden="true" />
                        Community · Just for Love
                      </div>
                      {perksSummary.trim() ? (
                        <p className="line-clamp-2 text-xs text-copy-secondary">
                          Perks: {perksSummary.trim()}
                        </p>
                      ) : null}
                    </div>
                  ) : (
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
                  )}
                </div>
              </div>
            </>
          ) : null}

          {mode === "create" && !isAdminMode ? (
            isUnfunded ? (
              <section className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5">
                <header className="flex items-start justify-between gap-3">
                  <section>
                    <h3 className="text-sm font-bold text-copy-primary">Community Partner Pass</h3>
                    <p className="mt-1 text-xs text-copy-muted">
                      No ETB deposit or JamiDev checkout required
                    </p>
                  </section>
                  <Heart className="size-5 shrink-0 text-brand" aria-hidden="true" />
                </header>
                <p className="border-t border-border-subtle pt-3 text-xs leading-5 text-copy-muted">
                  Submitting this campaign uses 1 community credit from your Partner Pass ({unfundedCredits} available) and sends it directly for admin review.
                </p>
              </section>
            ) : (
              <section className="min-w-0 space-y-4 rounded-2xl border border-surface-border bg-surface p-4 sm:p-5">
                <header className="flex flex-wrap items-start justify-between gap-2">
                  <section className="min-w-0">
                    <h3 className="text-sm font-bold text-copy-primary">Campaign budget</h3>
                    <p className="mt-1 text-xs text-copy-muted">Pay with Brand Credit or per-campaign JamiDev checkout</p>
                  </section>
                  <p className="font-mono text-xl font-bold tabular-nums text-copy-primary sm:text-2xl">{formatEtb(estimator.budgetSantim)}</p>
                </header>
                <dl className="space-y-2 border-t border-border-subtle pt-3 text-sm">
                  <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5"><dt className="text-copy-muted">Available Brand Credit</dt><dd className="font-mono font-semibold tabular-nums">{formatEtb(walletBalanceSantim)}</dd></p>
                  {useBrandCredit && walletBalanceSantim > 0 && estimator.budgetSantim > 0 ? (
                    <>
                      <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                        <dt className="text-copy-muted">Brand Credit applied</dt>
                        <dd className="font-mono font-semibold tabular-nums text-brand">
                          -{formatEtb(Math.min(walletBalanceSantim, estimator.budgetSantim))}
                        </dd>
                      </p>
                      <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                        <dt className="text-copy-muted">Due via JamiDev</dt>
                        <dd className="font-mono font-semibold tabular-nums">
                          {formatEtb(Math.max(0, estimator.budgetSantim - walletBalanceSantim))}
                        </dd>
                      </p>
                    </>
                  ) : (
                    <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5"><dt className="text-copy-muted">Funding source</dt><dd className="font-semibold">JamiDev checkout</dd></p>
                  )}
                </dl>
                {useBrandCredit && walletBalanceSantim >= estimator.budgetSantim ? (
                  <p className="flex items-start gap-2 rounded-xl bg-brand-dim px-3 py-3 text-xs font-medium text-brand">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    Budget covered 100% by Brand Credit. Submit the campaign for admin review.
                  </p>
                ) : useBrandCredit && walletBalanceSantim > 0 ? (
                  <p className="text-xs leading-5 text-copy-muted">
                    1. Apply {formatEtb(Math.min(walletBalanceSantim, estimator.budgetSantim))} Brand Credit and pay the remaining{" "}
                    {formatEtb(Math.max(0, estimator.budgetSantim - walletBalanceSantim))} via JamiDev checkout. 2. Once paid, your campaign is submitted for admin review automatically.
                  </p>
                ) : (
                  <p className="text-xs leading-5 text-copy-muted">
                    1. Pay the exact campaign budget via JamiDev checkout (any excess is credited to your Brand Wallet). 2. Once paid, your campaign is submitted for admin review automatically.
                  </p>
                )}
              </section>
            )
          ) : null}

        </aside>
      </div>
    </form>
  );
}
