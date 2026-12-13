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
  CircleDollarSign,
  ImageIcon,
  Link2,
  LoaderCircle,
  Music2,
  Pencil,
  Plus,
  Copy,
  Save,
  Scissors,
  Send,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import type { CampaignType, SocialPlatform } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TRANSFER_CHANNELS } from "@/lib/brand/transfer-proof";
import type { BankTransferInstructions } from "@/lib/brand/bank-instructions";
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
  { id: 3, title: "Review & fund", subtitle: "Check details and payment" },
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
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [busyAction, setBusyAction] = useState<"draft" | "submit" | null>(null);
  const [uploadingField, setUploadingField] = useState<"assets" | "cover" | null>(null);
  const isSubmittingRef = useRef(false);
  // Track Brand Credit wallet balance for all-or-nothing campaign funding.
  const [walletBalanceSantim, setWalletBalanceSantim] = useState<number>(0);
  const [useBrandCredit, setUseBrandCredit] = useState(false);
  const [walletTopUpsEnabled, setWalletTopUpsEnabled] = useState(false);
  const [walletSettingsLoaded, setWalletSettingsLoaded] = useState(false);
  // Keep the linked bank request and its proof fields on the final review step.
  const [bankInstructions, setBankInstructions] = useState<BankTransferInstructions | null>(null);
  const [topUp, setTopUp] = useState<{ id: string; amountSantim: number; referenceCode: string; status: string } | null>(null);
  const [transferChannel, setTransferChannel] = useState("CBE");
  const [bankTransactionId, setBankTransactionId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [completedCampaignId, setCompletedCampaignId] = useState<string | null>(null);
  const [proofSubmitted, setProofSubmitted] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);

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
    fetch("/api/brand/wallet/top-ups")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { enabled?: boolean; balanceSantim?: number; bankInstructions?: BankTransferInstructions } | null) => {
        setWalletTopUpsEnabled(Boolean(json?.enabled));
        if (typeof json?.balanceSantim === "number") setWalletBalanceSantim(json.balanceSantim);
        setBankInstructions(json?.bankInstructions ?? null);
        setWalletSettingsLoaded(true);
      })
      .catch(() => setWalletSettingsLoaded(true));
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
      ...(mode === "create" && !form.id && !isAdminMode
        ? { useBrandCredit: walletTopUpsEnabled ? walletBalanceSantim >= budgetSantim : useBrandCredit && walletBalanceSantim >= budgetSantim }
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
          { duration: 5000 },
        );
        if (shouldSubmit && walletTopUpsEnabled) setCompletedCampaignId(campaignId);
        else router.push(`/brand/campaigns/${campaignId}`);
      }
      router.refresh();
    } catch (err) {
      isSubmittingRef.current = false;
      setBusyAction(null);
      toast.error(err instanceof Error ? err.message : "Request failed.");
    }
  }

  // Saves the campaign draft and creates the exact linked bank shortfall without leaving this step.
  async function createCampaignTransferRequest() {
    if (busyAction !== null) return;
    const budgetSantim = parseEtbToSantim(form.budgetEtb) ?? 0;
    const amountSantim = budgetSantim - walletBalanceSantim;
    if (amountSantim <= 0) return toast.error("Your available Brand Credit already covers this campaign.");
    setBusyAction("submit");
    try {
      const payload = buildPayload();
      if (!payload.rightsConfirmed) throw new Error("Confirm content rights before requesting payment.");
      const campaignRes = await fetch(form.id ? `/api/brand/campaigns/${encodeURIComponent(form.id)}` : "/api/brand/campaigns", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const campaignData = await campaignRes.json();
      if (!campaignRes.ok || !campaignData.campaign?.id) throw new Error(campaignData.error || "Could not save campaign draft.");
      const campaignId = campaignData.campaign.id as string;
      setForm((previous) => ({ ...previous, id: campaignId }));
      const response = await fetch("/api/brand/wallet/top-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountSantim, campaignId }),
      });
      const data = await response.json();
      if (!response.ok || !data.topUp) throw new Error(data.error || "Could not create bank transfer request.");
      setTopUp(data.topUp);
      setPaymentDialogOpen(true);
      toast.success("Bank transfer details are ready. Transfer the amount, then submit your proof here.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not prepare bank transfer.");
    } finally {
      setBusyAction(null);
    }
  }

  // Sends payment proof and campaign review from the same final-step action.
  async function submitCampaignAndPayment() {
    if (!topUp || !form.id || busyAction !== null) return;
    if (!proofSubmitted && bankTransactionId.trim().length < 4) return toast.error("Enter the bank transaction ID.");
    setBusyAction("submit");
    try {
      if (!proofSubmitted) {
        const proofRes = await fetch(`/api/brand/wallet/top-ups/${encodeURIComponent(topUp.id)}/proof`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: transferChannel, bankTransactionId, receiptUrl: receiptUrl || null }),
        });
        const proofData = await proofRes.json();
        if (!proofRes.ok) throw new Error(proofData.error || "Could not submit payment proof.");
        setProofSubmitted(true);
        setTopUp((previous) => previous ? { ...previous, status: "SUBMITTED" } : previous);
      }
      const campaignRes = await fetch(`/api/brand/campaigns/${encodeURIComponent(form.id)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rightsConfirmed: form.rightsConfirmed }),
      });
      const campaignData = await campaignRes.json();
      if (!campaignRes.ok) throw new Error(campaignData.error || "Payment proof was received, but campaign submission needs to be retried.");
      setCompletedCampaignId(form.id);
      toast.success("Campaign and payment sent to the admin for review.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit campaign and payment.");
    } finally {
      setBusyAction(null);
    }
  }

  // Uploads an optional bank receipt through the existing brand receipt endpoint.
  async function uploadTransferReceipt(file?: File) {
    if (!file) return;
    setBusyAction("submit");
    try {
      const body = new FormData();
      body.append("kind", "receipt");
      body.append("file", file);
      const response = await fetch("/api/brand/upload", { method: "POST", body });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Could not upload receipt.");
      setReceiptUrl(data.url);
      toast.success("Receipt attached.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload receipt.");
    } finally {
      setBusyAction(null);
    }
  }

  // Lets the brand copy the unique bank reference directly from the funding card.
  async function copyTransferReference() {
    if (!topUp) return;
    try {
      await navigator.clipboard.writeText(topUp.referenceCode);
      toast.success("Bank reference copied.");
    } catch {
      toast.error("Could not copy the bank reference. Select and copy it manually.");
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

  const activePlatforms =
    form.platforms.length > 0
      ? form.platforms.map((p) => PLATFORMS.find((x) => x.value === p)?.label ?? p)
      : ["TikTok", "Instagram Reels", "YouTube Shorts"];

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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Visual Stepper */}
      <nav
        aria-label="Campaign builder steps"
        className="rounded-2xl border border-surface-border bg-surface p-2"
      >
        <div className="grid gap-2 sm:grid-cols-4">
          {STEPS.map((item) => {
            const active = step === item.id;
            const completed = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { if (!topUp) setStep(item.id); }}
                disabled={Boolean(topUp)}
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

              <section className="space-y-3">
                <header>
                  <h3 className="text-sm font-semibold text-copy-primary">Campaign media</h3>
                  <p className="mt-1 text-xs text-copy-muted">
                    Share useful files and examples. These are optional and can be added later.
                  </p>
                </header>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Brand assets"
                    hint="One downloadable file or shared folder, such as logos or a product kit. Max 50 MB. Use Reference materials for separate web links."
                  >
                    <div className="flex items-center gap-2">
                      <Input
                        type="url"
                        value={form.assetsUrl}
                        onChange={(e) => setForm((prev) => ({ ...prev, assetsUrl: e.target.value }))}
                        placeholder="Paste a Drive, Dropbox, or file link"
                        className="h-11 rounded-xl bg-base"
                      />
                      <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-edge bg-surface px-3 text-xs font-semibold text-copy-primary transition-colors hover:bg-muted">
                        {uploadingField === "assets" ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>{uploadingField === "assets" ? "Uploading…" : "Upload file"}</span>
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
                    label="Example video (optional)"
                    hint="One public video showing the style creators should follow."
                  >
                    <Input
                      type="url"
                      value={form.exampleVideoUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, exampleVideoUrl: e.target.value }))}
                      placeholder="Paste a TikTok, Instagram, YouTube, or video link"
                      className="h-11 rounded-xl bg-base"
                    />
                  </Field>

                  <Field
                    label="Cover image (optional)"
                    hint="Image shown on the campaign card. Upload PNG, JPG, WebP, or GIF up to 5 MB, or paste a link."
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Input
                          type="url"
                          value={form.coverImageUrl}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                          }
                          placeholder="Paste an image link"
                          className="h-11 rounded-xl bg-base"
                        />
                        <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-edge bg-surface px-3 text-xs font-semibold text-copy-primary transition-colors hover:bg-muted">
                          {uploadingField === "cover" ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <span>{uploadingField === "cover" ? "Uploading…" : "Upload image"}</span>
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
              </section>
            </div>
          ) : null}

          {step === 3 ? (
            <section className="space-y-6">
              {completedCampaignId ? (
                <section className="space-y-2 rounded-xl border border-brand/30 bg-brand-dim/20 p-4">
                  <h2 className="text-lg font-bold text-copy-primary">Sent for admin review</h2>
                  <p className="text-sm text-copy-secondary">Your campaign and bank payment proof are together in the review queue. The transfer amount is not available as Brand Credit until an admin verifies it.</p>
                  <Link className="inline-flex text-sm font-semibold text-brand underline" href={`/brand/campaigns/${completedCampaignId}`}>View campaign status</Link>
                </section>
              ) : <>
              <header>
                <h2 className="text-lg font-bold text-copy-primary">Review your campaign</h2>
                <p className="mt-1 text-sm text-copy-secondary">Check what creators and the admin will see.</p>
              </header>
              {/* Campaign overview is grouped into the same three review sections shown in the reference flow. */}
              <section className="space-y-5 rounded-2xl border border-surface-border bg-base p-6">
                <header className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-copy-primary">Campaign details</h3>
                  <Button type="button" variant="ghost" size="sm" disabled={Boolean(topUp)} onClick={() => setStep(0)}><Pencil className="size-4" aria-hidden="true" />Edit</Button>
                </header>
                <section className="flex items-center gap-4">
                  {validCoverUrl ? <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={validCoverUrl} alt="Campaign cover" className="size-20 shrink-0 rounded-xl object-cover" />
                  </> : <span className="grid size-20 shrink-0 place-items-center rounded-xl bg-brand-dim text-brand"><SelectedTypeIcon className="size-9" aria-hidden="true" /></span>}
                  <section className="min-w-0">
                    <h4 className="truncate text-lg font-semibold text-copy-primary">{form.title || "Untitled campaign"}</h4>
                    <ul className="mt-2 flex flex-wrap gap-2 text-xs text-copy-secondary">
                      <li className="rounded-md bg-subtle px-2 py-1">{selectedTypeMeta.label}</li>
                      <li className="rounded-md bg-subtle px-2 py-1">Public</li>
                      <li className="rounded-md bg-subtle px-2 py-1">{form.moderationMode === "AUTO" ? "No application needed" : "Application required"}</li>
                    </ul>
                  </section>
                </section>
              </section>

              <section className="space-y-5 rounded-2xl border border-surface-border bg-base p-6">
                <header className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-copy-primary">Campaign config</h3>
                  <Button type="button" variant="ghost" size="sm" disabled={Boolean(topUp)} onClick={() => setStep(2)}><Pencil className="size-4" aria-hidden="true" />Edit</Button>
                </header>
                <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <section className="rounded-xl bg-subtle p-3"><dt className="text-xs text-copy-muted">Total budget</dt><dd className="mt-1 text-xl font-bold text-copy-primary">{formatEtb(estimator.budgetSantim)}</dd><dd className="text-xs text-copy-muted">Campaign funding</dd></section>
                  <section className="rounded-xl bg-subtle p-3"><dt className="text-xs text-copy-muted">CPM</dt><dd className="mt-1 text-xl font-bold text-copy-primary">{estimator.cpmSantim ? formatEtb(estimator.cpmSantim) : "—"}</dd><dd className="text-xs text-copy-muted">per 1K views</dd></section>
                  <section className="rounded-xl bg-subtle p-3"><dt className="text-xs text-copy-muted">Max per post</dt><dd className="mt-1 text-xl font-bold text-copy-primary">{form.capPerPostEtb ? formatEtb(parseEtbToSantim(form.capPerPostEtb) ?? 0) : "No cap"}</dd><dd className="text-xs text-copy-muted">per video</dd></section>
                  <section className="rounded-xl bg-subtle p-3"><dt className="text-xs text-copy-muted">Expected views</dt><dd className="mt-1 text-xl font-bold text-copy-primary">{estimatedViews === null ? "—" : `~${new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(estimatedViews)}`}</dd><dd className="text-xs text-copy-muted">estimated at this CPM</dd></section>
                </dl>
                <dl className="grid gap-3 border-t border-border-subtle pt-3 text-sm sm:grid-cols-2">
                  <section><dt className="text-copy-muted">Platforms <Button type="button" variant="ghost" size="sm" disabled={Boolean(topUp)} onClick={() => setStep(1)}>Edit</Button></dt><dd className="mt-1 flex flex-wrap gap-2">{activePlatforms.map((platform) => <span key={platform} className="rounded-md bg-subtle px-2 py-1">{platform}</span>)}</dd></section>
                  <p><dt className="text-copy-muted">Dates</dt><dd className="mt-1 font-medium">Live on approval until {form.endsAt ? new Date(form.endsAt).toLocaleDateString() : "Not set"}</dd></p>
                  <section className="sm:col-span-2"><dt className="text-copy-muted">Advanced controls</dt><dd className="mt-1 font-medium">{form.capPerCreatorEtb ? `Max ${formatEtb(parseEtbToSantim(form.capPerCreatorEtb) ?? 0)} per creator` : "No per-creator limit"}, paid from {Number(form.minViews || 0).toLocaleString("en-ET")} views{form.maxSubsPerDay ? `, ${form.maxSubsPerDay} posts a day per account` : ""}</dd></section>
                </dl>
              </section>

              <section className="space-y-5 rounded-2xl border border-surface-border bg-base p-6">
                <header className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-copy-primary">Brief &amp; assets</h3>
                  <Button type="button" variant="ghost" size="sm" disabled={Boolean(topUp)} onClick={() => setStep(0)}><Pencil className="size-4" aria-hidden="true" />Edit</Button>
                </header>
                <p className="whitespace-pre-wrap text-sm leading-6 text-copy-secondary">{form.brief || "Your campaign brief appears here."}</p>
                <section className="grid gap-3 border-t border-border-subtle pt-3 sm:grid-cols-2">
                  <section className="rounded-xl bg-brand-dim/40 p-3">
                    <h4 className="text-sm font-semibold text-copy-primary">Do</h4>
                    {splitRuleLines(form.dosRules, "Do").length ? <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-copy-secondary">{splitRuleLines(form.dosRules, "Do").map((rule, index) => <li key={`${index}-${rule}`}>{rule}</li>)}</ol> : <p className="mt-2 text-sm text-copy-muted">No extra instructions</p>}
                  </section>
                  <section className="rounded-xl bg-state-error/10 p-3">
                    <h4 className="text-sm font-semibold text-copy-primary">Don’t</h4>
                    {splitRuleLines(form.dontsRules, "Don’t").length ? <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-copy-secondary">{splitRuleLines(form.dontsRules, "Don’t").map((rule, index) => <li key={`${index}-${rule}`}>{rule}</li>)}</ol> : <p className="mt-2 text-sm text-copy-muted">No restrictions added</p>}
                  </section>
                </section>
                <section className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border-subtle pt-3 text-sm">
                  <p><span className="text-copy-muted">TikTok content: </span><span className="font-medium">Videos and slideshows</span></p>
                  {form.assetsUrl ? <a href={form.assetsUrl} target="_blank" rel="noreferrer" className="font-medium text-brand underline">Brand assets</a> : null}
                  {form.exampleVideoUrl ? <a href={form.exampleVideoUrl} target="_blank" rel="noreferrer" className="font-medium text-brand underline">Example video</a> : null}
                  {form.references.map((reference) => <a key={reference.url} href={reference.url} target="_blank" rel="noreferrer" className="font-medium text-brand underline">{reference.label}</a>)}
                  {form.requiresBioLink ? <p className="basis-full"><span className="text-copy-muted">Link in bio: </span><a href={form.bioLinkUrl} target="_blank" rel="noreferrer" className="break-all font-medium text-brand underline">{form.bioLinkUrl}</a></p> : null}
                </section>
                <Button type="button" variant="ghost" size="sm" disabled={Boolean(topUp)} onClick={() => setStep(1)}><Pencil className="size-4" aria-hidden="true" />Edit creator rules</Button>
              </section>
              </>}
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
                      Add up to 10 ordered HTTPS links creators should review, such as product pages, scripts, or inspiration. Use Campaign media for downloadable files or one example video.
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
                <h2 className="text-lg font-bold text-copy-primary">Set your budget and launch</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Field label="Campaign budget (ETB)">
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
                  <Field label="Pay per 1,000 views (ETB)" hint="Optional">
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

                <Field label="Fixed pay per post (ETB)" hint="Optional">
                  <Input
                    inputMode="decimal"
                    value={form.flatFeeEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, flatFeeEtb: e.target.value }))}
                    placeholder="0"
                    className="h-11 rounded-xl bg-base font-mono"
                  />
                </Field>
              </div>

              {mode === "create" && !isAdminMode && walletBalanceSantim > 0 && !walletTopUpsEnabled && (() => {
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
                        Pay with Brand Credit ({formatEtb(walletBalanceSantim)} available)
                      </strong>
                      {canPayWithCredit
                        ? "Use your credit to cover this campaign budget."
                        : `Add funds or lower the budget to ${formatEtb(walletBalanceSantim)} or less.`}
                    </span>
                  </label>
                );
              })()}

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Maximum per post (ETB)" hint="Optional limit">
                  <Input
                    inputMode="decimal"
                    value={form.capPerPostEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, capPerPostEtb: e.target.value }))}
                    placeholder="5000"
                    className="h-10 rounded-xl bg-base font-mono"
                  />
                </Field>

                <Field label="Maximum per creator (ETB)" hint="Optional limit">
                  <Input
                    inputMode="decimal"
                    value={form.capPerCreatorEtb}
                    onChange={(e) => setForm((prev) => ({ ...prev, capPerCreatorEtb: e.target.value }))}
                    placeholder="15000"
                    className="h-10 rounded-xl bg-base font-mono"
                  />
                </Field>

                <div className="space-y-2">
                  <Field label="Campaign ends">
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
                <h3 className="text-sm font-bold text-copy-primary">Confirm you can share these assets</h3>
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
                    I confirm we own or have permission to use all campaign files, music, and logos,
                    and allow creators to edit and post campaign content on social media.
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
                  onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2 | 3)}
                  disabled={Boolean(topUp)}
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
                  disabled={busyAction !== null || Boolean(topUp)}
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

              {step < 3 ? (
                <Button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2 | 3)}
                  className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover"
                >
                  Continue
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={busyAction !== null || Boolean(mode === "create" && !isAdminMode && !walletSettingsLoaded) || Boolean(walletTopUpsEnabled && mode === "create" && walletBalanceSantim < (parseEtbToSantim(form.budgetEtb) ?? 0) && !topUp) || Boolean(walletTopUpsEnabled && topUp && !proofSubmitted && bankTransactionId.trim().length < 4) || Boolean(completedCampaignId)}
                  onClick={() => {
                    if (walletTopUpsEnabled && mode === "create" && topUp) void submitCampaignAndPayment();
                    else void saveCampaign(true);
                  }}
                  className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover"
                >
                  {busyAction === "submit" ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-4" aria-hidden="true" />
                  )}
                  {walletTopUpsEnabled && mode === "create" ? topUp ? "Submit campaign & payment" : walletBalanceSantim >= (parseEtbToSantim(form.budgetEtb) ?? 0) ? "Submit for admin review" : "Create transfer request above" : submitLabel}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Visual Live Card Preview + Budget Split */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          <header className="space-y-1">
            <h2 className="text-base font-bold text-copy-primary">Creator preview</h2>
            <p className="text-sm text-copy-secondary">Updates as you edit. It becomes public after the campaign and payment are approved.</p>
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
                <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#023047] to-[#0A0A0C] text-white/90">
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
                <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#023047]">
                  Live preview
                </span>
              </div>
            </div>

            <div className="space-y-4 p-6">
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

          {/* Compact funding card mirrors the creator preview and budget layout from the reference screen. */}
          {walletTopUpsEnabled && mode === "create" && !isAdminMode ? (
            <section className="space-y-4 rounded-2xl border border-surface-border bg-surface p-5">
              <header className="flex items-start justify-between gap-3">
                <section>
                  <h3 className="text-sm font-bold text-copy-primary">Campaign budget</h3>
                  <p className="mt-1 text-xs text-copy-muted">One payment for this campaign</p>
                </section>
                <p className="font-mono text-2xl font-bold tabular-nums text-copy-primary">{formatEtb(estimator.budgetSantim)}</p>
              </header>
              <dl className="space-y-2 border-t border-border-subtle pt-3 text-sm">
                <p className="flex items-center justify-between gap-3"><dt className="text-copy-muted">Brand Credit</dt><dd className="font-mono font-semibold">− {formatEtb(Math.min(walletBalanceSantim, estimator.budgetSantim))}</dd></p>
                <p className="flex items-center justify-between gap-3"><dt className="text-copy-muted">Pay by bank</dt><dd className="font-mono font-semibold">{formatEtb(Math.max(0, estimator.budgetSantim - walletBalanceSantim))}</dd></p>
              </dl>
              {walletBalanceSantim >= estimator.budgetSantim ? (
                <p className="flex items-start gap-2 rounded-xl bg-brand-dim px-3 py-3 text-sm font-medium text-brand"><CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Budget covered by Brand Credit. Submit the campaign for admin review.</p>
              ) : topUp ? (
                <section className="space-y-4 rounded-xl border border-brand/25 bg-brand-dim/20 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-copy-primary"><CircleDollarSign className="size-4 text-brand" aria-hidden="true" />Transfer request ready</p>
                  <p className="text-sm text-copy-secondary">Send exactly <strong className="font-mono text-copy-primary">{formatEtb(topUp.amountSantim)}</strong>, then add your transaction ID in transfer details.</p>
                  <section className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2">
                    <p className="min-w-0"><span className="block text-xs text-copy-muted">Bank reference</span><strong className="break-all font-mono text-sm text-copy-primary">{topUp.referenceCode}</strong></p>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void copyTransferReference()} aria-label="Copy bank reference"><Copy className="size-4" aria-hidden="true" />Copy</Button>
                  </section>
                  <p className="text-xs text-copy-muted">Include this reference in your bank transfer remark. The campaign goes live after admin approval.</p>
                  {proofSubmitted ? <p className="flex items-center gap-2 text-xs font-semibold text-brand"><CheckCircle2 className="size-4" aria-hidden="true" />Payment details added</p> : null}
                  <Button type="button" variant="outline" onClick={() => setPaymentDialogOpen(true)} className="w-full rounded-xl">
                    {proofSubmitted ? "View transfer details" : bankTransactionId.trim().length >= 4 ? "Edit transfer details" : "Enter transfer details"}
                  </Button>
                </section>
              ) : (
                <Button type="button" disabled={busyAction !== null} onClick={() => void createCampaignTransferRequest()} className="w-full rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
                  {busyAction === "submit" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                  Create bank reference
                </Button>
              )}
              <p className="text-xs text-copy-muted">Your campaign and payment go to the admin together. Funds are not available until verified.</p>
            </section>
          ) : null}

        </aside>
      </div>
      {/* Keeps bank instructions and proof entry out of the campaign summary until the brand opens them. */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Bank transfer details</DialogTitle>
            <DialogDescription>Transfer the amount below and include the reference in your bank remark.</DialogDescription>
          </DialogHeader>
          {topUp && bankInstructions ? <section className="space-y-3 rounded-xl bg-subtle p-4 text-sm">
            <p>Transfer <strong className="font-mono">{formatEtb(topUp.amountSantim)}</strong> · Reference <strong className="font-mono">{topUp.referenceCode}</strong></p>
            <dl className="grid gap-2 sm:grid-cols-2">
              <p><dt className="text-copy-muted">Bank</dt><dd className="font-semibold">{bankInstructions.bankName}</dd></p>
              <p><dt className="text-copy-muted">Account</dt><dd className="font-mono font-semibold">{bankInstructions.accountNumber}</dd></p>
              <p><dt className="text-copy-muted">Name</dt><dd className="font-semibold">{bankInstructions.accountName}</dd></p>
              <p><dt className="text-copy-muted">Branch</dt><dd className="font-semibold">{bankInstructions.branch}</dd></p>
            </dl>
          </section> : null}
          {!proofSubmitted ? <section className="space-y-4">
            <label className="block space-y-1.5 text-sm font-semibold">Paid with
              <select className="h-10 w-full rounded-xl border border-surface-border bg-base px-3" value={transferChannel} onChange={(event) => setTransferChannel(event.target.value)}>{TRANSFER_CHANNELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
            </label>
            <label className="block space-y-1.5 text-sm font-semibold">Bank transaction ID
              <Input required minLength={4} maxLength={80} value={bankTransactionId} onChange={(event) => setBankTransactionId(event.target.value)} placeholder="Transaction or FT reference" />
            </label>
            <section className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-surface-border bg-base px-3 text-sm font-medium text-copy-primary hover:bg-subtle">
                <Upload className="size-4" aria-hidden="true" />{receiptUrl ? "Replace receipt" : "Add receipt (optional)"}
                <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={busyAction !== null} onChange={(event) => { void uploadTransferReceipt(event.target.files?.[0]); event.target.value = ""; }} />
              </label>
              {receiptUrl ? <p className="text-xs text-copy-muted">Receipt attached</p> : null}
            </section>
          </section> : <p className="rounded-lg bg-brand-dim p-3 text-sm text-brand">Payment details are ready to submit with your campaign.</p>}
          <Button type="button" disabled={!proofSubmitted && bankTransactionId.trim().length < 4} onClick={() => setPaymentDialogOpen(false)} className="w-full rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
            {proofSubmitted ? "Done" : "Save transfer details"}
          </Button>
        </DialogContent>
      </Dialog>
    </form>
  );
}
