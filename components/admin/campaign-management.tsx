"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  ExternalLink,
  Heart,
  LayoutGrid,
  List,
  Music2,
  Pencil,
  Plus,
  Scissors,
  Search,
  Stamp,
  Video,
  X,
} from "lucide-react";
import { Loading } from "@/components/ui/loading";
import { toast } from "sonner";
import {
  CampaignDetailWorkspace,
  type AdminCampaignDetail,
} from "@/components/admin/campaign-detail-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatEtb, formatEtbInput } from "@/lib/utils";

type CampaignStatus = "DRAFT" | "LIVE" | "SETTLING" | "CLOSED";
type ReviewStatus = "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED";
type CampaignType = "CLIPPING" | "MUSIC" | "LOGO" | "UGC";
type ModerationMode = "MANUAL" | "AUTO";
type SocialPlatform = "TIKTOK" | "INSTAGRAM" | "YOUTUBE";

const ADMIN_TYPE_META: Record<CampaignType, { label: string; icon: typeof Scissors }> = {
  CLIPPING: { label: "Clipping", icon: Scissors },
  MUSIC: { label: "Music", icon: Music2 },
  LOGO: { label: "Logo", icon: Stamp },
  UGC: { label: "UGC", icon: Video },
};

const ADMIN_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
};

function AdminPlatformIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === "TIKTOK") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52V6.78a4.85 4.85 0 0 1-1-.09z" />
      </svg>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <svg
        viewBox="0 0 24 24"
        className="size-3.5 fill-none stroke-current"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" />
    </svg>
  );
}

function AdminPlatformIcons({ platforms }: { platforms: SocialPlatform[] }) {
  const list: SocialPlatform[] =
    platforms.length > 0 ? platforms : ["TIKTOK", "INSTAGRAM", "YOUTUBE"];
  return (
    <div className="flex items-center gap-1">
      {list.map((platform) => (
        <span
          key={platform}
          title={ADMIN_PLATFORM_LABELS[platform]}
          aria-label={ADMIN_PLATFORM_LABELS[platform]}
          className="grid size-6 place-items-center rounded-md border border-border-subtle bg-subtle text-copy-secondary"
        >
          <AdminPlatformIcon platform={platform} />
        </span>
      ))}
    </div>
  );
}

function AdminCampaignThumb({
  campaign,
  size = "card",
}: {
  campaign: Campaign;
  size?: "card" | "row";
}) {
  const Icon = ADMIN_TYPE_META[campaign.type].icon;
  if (campaign.coverImageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={campaign.coverImageUrl}
        alt={campaign.title}
        className={cn(
          "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
          size === "card" ? "h-full w-full" : "size-11 shrink-0 rounded-lg",
        )}
      />
    );
  }
  return (
    <div
      className={cn(
        "grid place-items-center bg-gradient-to-br from-midnight via-midnight/95 to-brand/40 text-white/90",
        size === "card" ? "h-full w-full" : "size-11 shrink-0 rounded-lg",
      )}
    >
      <Icon className={size === "card" ? "size-9 opacity-80" : "size-4 opacity-90"} aria-hidden="true" />
    </div>
  );
}

type Campaign = AdminCampaignDetail;

type BrandOption = { id: string; name: string };

type CampaignForm = {
  brandId: string;
  title: string;
  brief: string;
  assetsUrl: string;
  coverImageUrl: string;
  type: CampaignType;
  moderationMode: ModerationMode;
  budgetEtb: string;
  cpmEtb: string;
  flatFeeEtb: string;
  minViews: string;
  capPerPostEtb: string;
  capPerCreatorEtb: string;
  maxSubsPerDay: string;
  categories: string;
  languages: string;
  platforms: SocialPlatform[];
  endsAt: string;
  isFeatured: boolean;
  rightsConfirmed: boolean;
  resubmit: boolean;
};

const controlClass = "mt-1";

function toLocalInput(date: Date) {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

function emptyForm(brandId = ""): CampaignForm {
  return {
    brandId,
    title: "",
    brief: "",
    assetsUrl: "",
    coverImageUrl: "",
    type: "CLIPPING",
    moderationMode: "MANUAL",
    budgetEtb: "",
    cpmEtb: "",
    flatFeeEtb: "0",
    minViews: "1000",
    capPerPostEtb: "",
    capPerCreatorEtb: "",
    maxSubsPerDay: "",
    categories: "",
    languages: "",
    platforms: [],
    endsAt: "",
    isFeatured: false,
    rightsConfirmed: false,
    resubmit: false,
  };
}

function formFromCampaign(campaign: Campaign): CampaignForm {
  return {
    brandId: campaign.brandId,
    title: campaign.title,
    brief: campaign.brief,
    assetsUrl: campaign.assetsUrl ?? "",
    coverImageUrl: campaign.coverImageUrl ?? "",
    type: campaign.type,
    moderationMode: campaign.moderationMode,
    budgetEtb: formatEtbInput(campaign.budgetSantim),
    cpmEtb: campaign.cpmSantim === null ? "" : formatEtbInput(campaign.cpmSantim),
    flatFeeEtb: formatEtbInput(campaign.flatFeeSantim),
    minViews: String(campaign.minViews),
    capPerPostEtb: campaign.capPerPostSantim === null ? "" : formatEtbInput(campaign.capPerPostSantim),
    capPerCreatorEtb: campaign.capPerCreatorSantim === null ? "" : formatEtbInput(campaign.capPerCreatorSantim),
    maxSubsPerDay: campaign.maxSubsPerDay === null ? "" : String(campaign.maxSubsPerDay),
    categories: campaign.categories.join(", "),
    languages: campaign.languages.join(", "),
    platforms: campaign.platforms,
    endsAt: toLocalInput(new Date(campaign.endsAt)),
    isFeatured: campaign.isFeatured,
    rightsConfirmed: Boolean(campaign.rightsConfirmedAt),
    resubmit: false,
  };
}

function parseEtb(value: string, label: string, optional = false): number | null {
  if (optional && value.trim() === "") return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) {
    throw new Error(`${label} must be a non-negative ETB amount with up to two decimal places.`);
  }
  return Math.round(Number(value) * 100);
}

async function requestJson(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let result: { error?: string } = {};
  if (text) {
    try {
      result = JSON.parse(text) as { error?: string };
    } catch {
      if (!response.ok) {
        throw new Error(`Request failed (${response.status} ${response.statusText || "Error"}).`);
      }
      throw new Error("The server returned an invalid JSON response.");
    }
  }
  if (!response.ok) {
    throw new Error(result.error ?? `The request could not be completed (${response.status}).`);
  }
  return result;
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 text-xs font-semibold text-copy-secondary ${className}`}>
      {label}
      {children}
    </label>
  );
}

function campaignStatusClass(status: CampaignStatus) {
  if (status === "LIVE") return "border-state-success/40 bg-state-success/10 text-state-success";
  if (status === "CLOSED") return "border-surface-border bg-subtle text-copy-muted";
  if (status === "SETTLING") return "border-state-warning/40 bg-state-warning/10 text-state-warning";
  return "border-surface-border bg-subtle text-copy-secondary";
}

function reviewLabel(status: ReviewStatus) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function CampaignManagement({
  campaignId,
}: {
  campaignId?: string;
} = {}) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(campaignId ?? null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "NEEDS_REVIEW" | "LIVE" | "CLOSED">("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CampaignForm>(emptyForm());
  const [reviewExplanation, setReviewExplanation] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selected = campaigns.find((campaign) => campaign.id === selectedId) ?? null;

  async function loadCampaigns() {
    try {
      if (campaignId) {
        const response = await requestJson(`/api/admin/campaigns/${campaignId}`, "GET") as {
          campaign: Campaign;
        };
        setCampaigns([response.campaign]);
        setSelectedId(response.campaign.id);
        setForm(formFromCampaign(response.campaign));
        setError("");
        return;
      }
      const response = await requestJson("/api/admin/campaigns", "GET") as {
        campaigns: Campaign[];
        brands: BrandOption[];
      };
      setCampaigns(response.campaigns);
      setBrands(response.brands);
      setError("");
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Unable to load campaigns.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const endpoint = campaignId ? `/api/admin/campaigns/${campaignId}` : "/api/admin/campaigns";
    void requestJson(endpoint, "GET")
      .then((rawResult) => {
        if (!active) return;
        if (campaignId) {
          const result = rawResult as { campaign: Campaign };
          setCampaigns([result.campaign]);
          setSelectedId(result.campaign.id);
          setForm(formFromCampaign(result.campaign));
        } else {
          const result = rawResult as { campaigns?: Campaign[]; brands?: BrandOption[] };
          setCampaigns(result.campaigns ?? []);
          setBrands(result.brands ?? []);
        }
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        const message = loadError instanceof Error ? loadError.message : "Unable to load campaigns.";
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [campaignId]);

  function updateForm<K extends keyof CampaignForm>(key: K, value: CampaignForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const editingCampaign = selectedId ? campaigns.find((c) => c.id === selectedId) : null;
      const isEditingUnfunded = editingCampaign?.fundingMode === "UNFUNDED";
      const budgetSantim = parseEtb(form.budgetEtb, "Budget") ?? 0;
      if (!isEditingUnfunded && budgetSantim <= 0) {
        throw new Error("Budget must be greater than zero.");
      }

      const fullPayload = {
        title: form.title,
        brief: form.brief,
        assetsUrl: form.assetsUrl || null,
        coverImageUrl: form.coverImageUrl || null,
        type: form.type,
        moderationMode: form.moderationMode,
        budgetSantim,
        cpmSantim: parseEtb(form.cpmEtb, "CPM", true),
        flatFeeSantim: parseEtb(form.flatFeeEtb, "Flat fee") ?? 0,
        minViews: Number(form.minViews),
        capPerPostSantim: parseEtb(form.capPerPostEtb, "Post cap", true),
        capPerCreatorSantim: parseEtb(form.capPerCreatorEtb, "Creator cap", true),
        maxSubsPerDay: form.maxSubsPerDay ? Number(form.maxSubsPerDay) : null,
        categories: form.categories.split(",").map((value) => value.trim()).filter(Boolean),
        languages: form.languages.split(",").map((value) => value.trim()).filter(Boolean),
        platforms: form.platforms,
        endsAt: new Date(form.endsAt).toISOString(),
        isFeatured: form.isFeatured,
        rightsConfirmed: form.rightsConfirmed,
      };

      if (selected && selected.status === "LIVE") {
        await requestJson(`/api/admin/campaigns/${selected.id}`, "PATCH", {
          endsAt: fullPayload.endsAt,
          isFeatured: fullPayload.isFeatured,
        });
      } else if (selected) {
        await requestJson(`/api/admin/campaigns/${selected.id}`, "PATCH", {
          ...fullPayload,
          resubmit: form.resubmit,
        });
      } else {
        await requestJson("/api/admin/campaigns", "POST", { ...fullPayload, brandId: form.brandId });
      }

      const successMessage = selected ? "Campaign changes saved." : "Campaign created and submitted for review.";
      setNotice(successMessage);
      toast.success(successMessage);
      setFormOpen(false);
      await loadCampaigns();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Unable to save the campaign.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function reviewCampaign(status: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED") {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const reviewResult = await requestJson(`/api/admin/campaigns/${selected.id}/review`, "POST", {
        status,
        explanation: reviewExplanation,
        rightsConfirmed: form.rightsConfirmed,
      });
      const published = (reviewResult as { campaign?: { status?: string } }).campaign?.status === "LIVE";
      const successMessage = published
        ? "Campaign approved and published. Creator alerts are queued."
        : `Campaign marked ${reviewLabel(status)}.`;
      setNotice(successMessage);
      toast.success(successMessage);
      setReviewExplanation("");
      await loadCampaigns();
    } catch (reviewError) {
      const message = reviewError instanceof Error ? reviewError.message : "Unable to review the campaign.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function publishCampaign() {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/admin/campaigns/${selected.id}/publish`, "POST");
      const successMessage = "Campaign published. Telegram broadcast is queued.";
      setNotice(successMessage);
      toast.success(successMessage);
      await loadCampaigns();
    } catch (publishError) {
      const message = publishError instanceof Error ? publishError.message : "Unable to publish the campaign.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function closeCampaign() {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/admin/campaigns/${selected.id}/close`, "POST");
      const successMessage = "Campaign closed and settlement queued.";
      setNotice(successMessage);
      toast.success(successMessage);
      await loadCampaigns();
    } catch (closeError) {
      const message = closeError instanceof Error ? closeError.message : "Unable to close the campaign.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function saveLiveSettings(input: { endsAt: string; isFeatured: boolean }) {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/admin/campaigns/${selected.id}`, "PATCH", input);
      const successMessage = "Campaign schedule updated.";
      setNotice(successMessage);
      toast.success(successMessage);
      await loadCampaigns();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Unable to update campaign.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function copyReport(token: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/report/${token}`);
      setNotice("Public report link copied.");
      toast.success("Public report link copied.");
      setError("");
    } catch {
      const message = "Clipboard access is unavailable in this browser.";
      setError(message);
      toast.error(message);
    }
  }

  const needsReviewCount = campaigns.filter((c) => c.status === "DRAFT" && c.reviewStatus === "SUBMITTED").length;
  const liveCount = campaigns.filter((c) => c.status === "LIVE").length;
  const closedCount = campaigns.filter((c) => c.status === "CLOSED" || c.status === "SETTLING").length;

  const filteredCampaigns = campaigns.filter((campaign) => {
    if (statusFilter === "NEEDS_REVIEW" && !(campaign.status === "DRAFT" && campaign.reviewStatus === "SUBMITTED")) {
      return false;
    }
    if (statusFilter === "LIVE" && campaign.status !== "LIVE") {
      return false;
    }
    if (statusFilter === "CLOSED" && campaign.status !== "CLOSED" && campaign.status !== "SETTLING") {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      campaign.title.toLowerCase().includes(q) ||
      campaign.brand.name.toLowerCase().includes(q) ||
      (campaign.submitter?.email?.toLowerCase().includes(q) ?? false) ||
      (campaign.submitter?.telegramUsername?.toLowerCase().includes(q) ?? false)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedCampaigns = filteredCampaigns.slice(startIndex, startIndex + pageSize);
  const showingFrom = filteredCampaigns.length === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + pageSize, filteredCampaigns.length);

  const pageNumbers: Array<number | "ellipsis"> = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i += 1) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (safePage > 3) pageNumbers.push("ellipsis");
    for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i += 1) {
      pageNumbers.push(i);
    }
    if (safePage < totalPages - 2) pageNumbers.push("ellipsis");
    pageNumbers.push(totalPages);
  }

  return (
    <div className="space-y-6">
      {campaignId && (!selected || formOpen) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-4">
          <Link
            href="/admin/campaigns"
            className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-copy-secondary transition-colors hover:text-brand"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to campaigns
          </Link>
          {selected && (
            <Button type="button" variant="outline" size="sm" onClick={() => void copyReport(selected.publicReportToken)}>
              <Clipboard className="size-4" aria-hidden="true" />
              Copy report link
            </Button>
          )}
        </div>
      ) : !campaignId ? (
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-border pb-5">
          <div>
            <h1 className="text-2xl font-bold">Campaigns</h1>
          </div>
          {brands.length > 0 ? (
            <Button asChild>
              <Link href="/admin/campaigns/new" target="_blank" rel="noopener noreferrer">
                <Plus aria-hidden="true" />
                New campaign
                <ExternalLink className="size-3.5 opacity-80" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button disabled>
              <Plus aria-hidden="true" />
              New campaign
            </Button>
          )}
        </header>
      ) : null}

      {/* Summary KPI Cards */}
      {!campaignId && (
      <section aria-label="Campaign summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter("ALL");
            setCurrentPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition-colors ${
            statusFilter === "ALL"
              ? "border-brand/50 bg-brand-dim/20"
              : "border-surface-border bg-card hover:bg-subtle/50"
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Total campaigns</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">{campaigns.length}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter("NEEDS_REVIEW");
            setCurrentPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition-colors ${
            statusFilter === "NEEDS_REVIEW"
              ? "border-brand/50 bg-brand-dim/20"
              : "border-surface-border bg-card hover:bg-subtle/50"
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Needs review</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-state-warning">{needsReviewCount}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter("LIVE");
            setCurrentPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition-colors ${
            statusFilter === "LIVE"
              ? "border-brand/50 bg-brand-dim/20"
              : "border-surface-border bg-card hover:bg-subtle/50"
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Live</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-state-success">{liveCount}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter("CLOSED");
            setCurrentPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition-colors ${
            statusFilter === "CLOSED"
              ? "border-brand/50 bg-brand-dim/20"
              : "border-surface-border bg-card hover:bg-subtle/50"
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Closed</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-secondary">{closedCount}</p>
        </button>
      </section>
      )}

      {campaignId && loading && (
        <p className="py-12 text-center text-sm text-copy-muted">Loading campaign…</p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3.5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-state-error" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-state-error">Error</p>
              <p className="mt-1 text-sm font-semibold leading-6 text-copy-primary">{error}</p>
            </div>
          </div>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-2xl border border-brand/30 bg-brand-dim px-4 py-3.5"
        >
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-brand">Update</p>
              <p className="mt-1 text-sm font-semibold leading-6 text-copy-primary">{notice}</p>
            </div>
          </div>
        </div>
      )}

      {formOpen && (
        <section className="border-y border-surface-border py-5" aria-labelledby="campaign-form-title">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="campaign-form-title" className="text-lg font-bold">{selected ? "Edit campaign" : "Create campaign"}</h2>
            <Button type="button" variant="ghost" size="icon" aria-label="Close campaign form" title="Close campaign form" onClick={() => setFormOpen(false)}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <form onSubmit={saveCampaign} className="space-y-5">
            {selected?.status === "LIVE" ? (
              <p className="text-sm text-copy-secondary">Live campaigns can only have their end date and featured status changed.</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {!selected && (
                    <Field label="Brand">
                      <Select
                        value={form.brandId || undefined}
                        onValueChange={(value) => updateForm("brandId", value)}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a brand" />
                        </SelectTrigger>
                        <SelectContent>
                          {brands.map((brand) => (
                            <SelectItem key={brand.id} value={brand.id}>
                              {brand.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                  <Field label="Campaign title">
                    <Input className={controlClass} value={form.title} onChange={(event) => updateForm("title", event.target.value)} required minLength={3} maxLength={120} />
                  </Field>
                  <Field label="Campaign type">
                    <Select
                      value={form.type}
                      onValueChange={(value) => updateForm("type", value as CampaignType)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CLIPPING">Clipping</SelectItem>
                        <SelectItem value="MUSIC">Music</SelectItem>
                        <SelectItem value="LOGO">Logo</SelectItem>
                        <SelectItem value="UGC">UGC</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Asset pack URL">
                    <Input className={controlClass} type="url" value={form.assetsUrl} onChange={(event) => updateForm("assetsUrl", event.target.value)} placeholder="https://" />
                  </Field>
                  <Field label="Campaign cover image URL">
                    <Input className={controlClass} type="url" value={form.coverImageUrl} onChange={(event) => updateForm("coverImageUrl", event.target.value)} placeholder="https://" />
                  </Field>
                </div>

                <Field label="Campaign brief">
                  <Textarea className={controlClass} value={form.brief} onChange={(event) => updateForm("brief", event.target.value)} required minLength={10} maxLength={8000} rows={4} />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Budget (ETB)"><Input className={controlClass} type="number" min="0" step="0.01" value={form.budgetEtb} onChange={(event) => updateForm("budgetEtb", event.target.value)} required /></Field>
                  <Field label="CPM (ETB, optional)"><Input className={controlClass} type="number" min="0" step="0.01" value={form.cpmEtb} onChange={(event) => updateForm("cpmEtb", event.target.value)} /></Field>
                  <Field label="Flat fee per post (ETB)"><Input className={controlClass} type="number" min="0" step="0.01" value={form.flatFeeEtb} onChange={(event) => updateForm("flatFeeEtb", event.target.value)} required /></Field>
                  <Field label="Minimum views per post"><Input className={controlClass} type="number" min="0" step="1" value={form.minViews} onChange={(event) => updateForm("minViews", event.target.value)} required /></Field>
                  <Field label="Per-post cap (ETB, optional)"><Input className={controlClass} type="number" min="0.01" step="0.01" value={form.capPerPostEtb} onChange={(event) => updateForm("capPerPostEtb", event.target.value)} /></Field>
                  <Field label="Per-creator cap (ETB, optional)"><Input className={controlClass} type="number" min="0.01" step="0.01" value={form.capPerCreatorEtb} onChange={(event) => updateForm("capPerCreatorEtb", event.target.value)} /></Field>
                  <Field label="Maximum submissions per day"><Input className={controlClass} type="number" min="1" step="1" value={form.maxSubsPerDay} onChange={(event) => updateForm("maxSubsPerDay", event.target.value)} /></Field>
                  <Field label="Categories (comma-separated)"><Input className={controlClass} value={form.categories} onChange={(event) => updateForm("categories", event.target.value)} placeholder="Music, Sports" /></Field>
                  <Field label="Content languages (comma-separated)"><Input className={controlClass} value={form.languages} onChange={(event) => updateForm("languages", event.target.value)} placeholder="Amharic, Afaan Oromoo" /></Field>
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-copy-secondary">Eligible platforms</legend>
                  <div className="flex flex-wrap gap-4">
                    {(["TIKTOK", "INSTAGRAM", "YOUTUBE"] as const).map((platform) => (
                      <label key={platform} className="inline-flex min-h-9 items-center gap-2 text-sm text-copy-secondary">
                        <input
                          className="size-4 accent-brand"
                          type="checkbox"
                          checked={form.platforms.includes(platform)}
                          onChange={(event) => updateForm(
                            "platforms",
                            event.target.checked
                              ? [...form.platforms, platform]
                              : form.platforms.filter((item) => item !== platform),
                          )}
                        />
                        {platform === "TIKTOK" ? "TikTok" : platform === "INSTAGRAM" ? "Instagram" : "YouTube"}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-copy-muted">No selection means the campaign accepts all three platforms.</p>
                </fieldset>

                <label className="flex items-start gap-2 text-sm text-copy-secondary">
                  <input className="mt-1 accent-brand" type="checkbox" checked={form.rightsConfirmed} onChange={(event) => updateForm("rightsConfirmed", event.target.checked)} />
                  Copyright and ownership confirmation has been reviewed and recorded.
                </label>
                <Field label="Clip moderation mode">
                  <Select
                    value={form.moderationMode}
                    onValueChange={(value) => updateForm("moderationMode", value as ModerationMode)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MANUAL">Manual review (Admin approves each clip)</SelectItem>
                      <SelectItem value="AUTO">Auto-approve (Clips passing pre-checks start tracking immediately)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                {selected?.reviewStatus === "CHANGES_REQUESTED" && (
                  <label className="flex items-start gap-2 text-sm text-copy-secondary">
                    <input className="mt-1 accent-brand" type="checkbox" checked={form.resubmit} onChange={(event) => updateForm("resubmit", event.target.checked)} />
                    Resubmit this draft after saving these changes.
                  </label>
                )}
              </>
            )}

            <div className="grid gap-4 sm:grid-cols-[minmax(12rem,1fr)_auto] sm:items-end">
              <Field label="Campaign end date">
                <Input className={controlClass} type="datetime-local" value={form.endsAt} onChange={(event) => updateForm("endsAt", event.target.value)} required />
              </Field>
              <label className="flex min-h-9 items-center gap-2 text-sm text-copy-secondary">
                <input className="accent-brand" type="checkbox" checked={form.isFeatured} onChange={(event) => updateForm("isFeatured", event.target.checked)} />
                Featured campaign
              </label>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap">
              <Button type="submit" disabled={busy || (!selected && !form.brandId)} className="min-h-11 w-full sm:w-auto">
                {busy ? <Loading size="sm" aria-hidden="true" /> : <Check aria-hidden="true" />}
                {selected ? "Save changes" : "Create and submit"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} className="min-h-11 w-full sm:w-auto">Cancel</Button>
            </div>
          </form>
        </section>
      )}

      {selected && !formOpen && (
        <CampaignDetailWorkspace
          campaign={selected}
          isStandalonePage={Boolean(campaignId)}
          busy={busy}
          rightsConfirmed={form.rightsConfirmed}
          onRightsConfirmedChange={(value) => updateForm("rightsConfirmed", value)}
          reviewExplanation={reviewExplanation}
          onReviewExplanationChange={setReviewExplanation}
          onReview={reviewCampaign}
          onPublish={publishCampaign}
          onCloseCampaign={closeCampaign}
          onSaveLiveSettings={saveLiveSettings}
          onOpenEdit={() => setFormOpen(true)}
          onClosePanel={campaignId ? undefined : () => setSelectedId(null)}
          onCopyReport={copyReport}
        />
      )}

      {!campaignId && (
      <section aria-labelledby="campaign-list-title" className="overflow-hidden rounded-2xl border border-surface-border bg-card shadow-sm">
        <div className="space-y-4 border-b border-surface-border p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="campaign-list-title" className="text-lg font-bold">Campaign register</h2>
              <p className="text-xs text-copy-muted">
                Showing {showingFrom}–{showingTo} of {filteredCampaigns.length} {filteredCampaigns.length === 1 ? "campaign" : "campaigns"}
                {filteredCampaigns.length !== campaigns.length ? ` (filtered from ${campaigns.length})` : ""}
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-copy-muted" aria-hidden="true" />
              <Input
                className="pl-9 pr-8"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search campaign, brand, or submitter..."
                aria-label="Search campaigns"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-copy-muted hover:text-copy-primary"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {([
                { id: "ALL", label: "All", count: campaigns.length },
                { id: "NEEDS_REVIEW", label: "Needs review", count: needsReviewCount },
                { id: "LIVE", label: "Live", count: liveCount },
                { id: "CLOSED", label: "Closed", count: closedCount },
              ] as const).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={statusFilter === tab.id ? "default" : "outline"}
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setCurrentPage(1);
                  }}
                >
                  {tab.label}
                  <span className="ml-1.5 rounded-full bg-black/10 px-1.5 py-0.5 text-[11px] tabular-nums dark:bg-white/10">
                    {tab.count}
                  </span>
                </Button>
              ))}
            </div>

            <div
              role="group"
              aria-label="View mode"
              className="inline-flex shrink-0 items-center rounded-xl border border-surface-border bg-subtle/50 p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                aria-label="Card view"
                title="Card view"
                className={cn(
                  "grid size-7 place-items-center rounded-lg transition-colors",
                  viewMode === "grid"
                    ? "bg-surface text-copy-primary shadow-xs"
                    : "text-copy-muted hover:text-copy-primary",
                )}
              >
                <LayoutGrid className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                aria-label="List view"
                title="List view"
                className={cn(
                  "grid size-7 place-items-center rounded-lg transition-colors",
                  viewMode === "list"
                    ? "bg-surface text-copy-primary shadow-xs"
                    : "text-copy-muted hover:text-copy-primary",
                )}
              >
                <List className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-copy-muted">Loading campaigns…</p>
        ) : filteredCampaigns.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-copy-secondary">No campaigns match the current filter.</p>
            {(statusFilter !== "ALL" || searchQuery.trim() !== "") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
              >
                Reset filters
              </Button>
            )}
          </div>
        ) : (
          <>
            {viewMode === "grid" ? (
              <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
                {paginatedCampaigns.map((campaign) => {
                  const isUnfunded = campaign.fundingMode === "UNFUNDED";
                  const spentPct =
                    campaign.budgetSantim > 0
                      ? Math.min(100, Math.round((campaign.spentSantim / campaign.budgetSantim) * 100))
                      : 0;
                  return (
                    <article
                      key={campaign.id}
                      className={cn(
                        "group flex flex-col overflow-hidden rounded-2xl border bg-base transition-all duration-200 hover:border-brand/40 hover:shadow-md",
                        selectedId === campaign.id ? "border-brand" : "border-surface-border",
                      )}
                    >
                      <Link
                        href={`/admin/campaigns/${campaign.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative aspect-[16/9] w-full overflow-hidden bg-midnight"
                      >
                        <AdminCampaignThumb campaign={campaign} size="card" />
                        <div
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
                          aria-hidden="true"
                        />
                        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                          <Badge variant="outline" className={cn("backdrop-blur-sm bg-surface/90", campaignStatusClass(campaign.status))}>
                            {campaign.status}
                          </Badge>
                          {isUnfunded ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                              <Heart className="size-3 fill-current" aria-hidden="true" />
                              Community
                            </span>
                          ) : (
                            <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                              {ADMIN_TYPE_META[campaign.type].label}
                            </span>
                          )}
                        </div>
                      </Link>

                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-copy-muted">
                              {campaign.brand.name} · {reviewLabel(campaign.reviewStatus)}
                            </p>
                            <Link
                              href={`/admin/campaigns/${campaign.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 block text-sm font-bold leading-snug text-copy-primary transition-colors group-hover:text-brand"
                            >
                              <span className="line-clamp-2">{campaign.title}</span>
                            </Link>
                          </div>
                          <AdminPlatformIcons platforms={campaign.platforms} />
                        </div>

                        <div className="mt-4 space-y-1.5">
                          {isUnfunded ? (
                            <div className="flex items-center justify-between rounded-xl bg-subtle/60 px-3 py-2 text-xs">
                              <span className="font-medium text-copy-secondary">Just for Love</span>
                              <span className="font-semibold text-copy-primary">Unfunded</span>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-mono font-semibold tabular-nums text-copy-primary">
                                  {formatEtb(campaign.spentSantim)}{" "}
                                  <span className="font-sans font-normal text-copy-muted">spent</span>
                                </span>
                                <span className="font-mono text-[11px] tabular-nums text-copy-muted">
                                  {spentPct}% of {formatEtb(campaign.budgetSantim)}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                                <div
                                  className="h-full rounded-full bg-brand transition-[width] duration-300"
                                  style={{ width: `${spentPct}%` }}
                                />
                              </div>
                            </>
                          )}
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border-subtle pt-3 text-xs">
                          <div>
                            <p className="text-[11px] text-copy-muted">Submissions</p>
                            <p className="mt-0.5 font-mono font-semibold tabular-nums text-copy-primary">
                              {campaign.submissionCount}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-copy-muted">Funding</p>
                            <p className="mt-0.5 font-semibold text-copy-primary">
                              {isUnfunded ? (
                                <span className="text-brand">Community</span>
                              ) : campaign.depositVerified ? (
                                <span className="text-state-success">Verified</span>
                              ) : (
                                <span className="text-copy-muted">Pending</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Copy report link for ${campaign.title}`}
                            title="Copy public report link"
                            onClick={() => void copyReport(campaign.publicReportToken)}
                          >
                            <Clipboard aria-hidden="true" />
                          </Button>
                          <Button asChild type="button" variant="outline" size="sm">
                            <Link href={`/admin/campaigns/${campaign.id}`} target="_blank" rel="noopener noreferrer">
                              <Pencil aria-hidden="true" />
                              Manage
                              <ExternalLink className="size-3.5 text-copy-muted" aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-subtle/70 text-[11px] font-bold uppercase tracking-wider text-copy-muted">
                  <tr>
                    <th className="px-4 py-3">Campaign / brand</th>
                    <th className="px-3 py-3">Submitter</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Submissions</th>
                    <th className="px-3 py-3 text-right">Spent</th>
                    <th className="px-3 py-3 text-right">Remaining</th>
                    <th className="px-3 py-3">Funding</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {paginatedCampaigns.map((campaign) => {
                    const isUnfunded = campaign.fundingMode === "UNFUNDED";
                    const remainingSantim = Math.max(0, campaign.budgetSantim - campaign.spentSantim);
                    return (
                      <tr key={campaign.id} className={selectedId === campaign.id ? "bg-brand-dim/30" : "transition-colors hover:bg-subtle/50"}>
                        <td className="max-w-72 px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <AdminCampaignThumb campaign={campaign} size="row" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-copy-primary">{campaign.title}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-copy-muted">
                                <span className="truncate">{campaign.brand.name} · {campaign.type}</span>
                                <AdminPlatformIcons platforms={campaign.platforms} />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="max-w-48 px-3 py-3.5 text-xs text-copy-secondary">
                          <span className="block truncate">{campaign.submitter?.email ?? (campaign.submitter?.telegramUsername ? `@${campaign.submitter.telegramUsername}` : "Not recorded")}</span>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant="outline" className={campaignStatusClass(campaign.status)}>{campaign.status}</Badge>
                            {(campaign.status === "SETTLING" || campaign.status === "CLOSED") && (
                              <span className="text-xs text-copy-secondary">
                                {campaign.closeReason === "ADMIN"
                                  ? "Closed early by admin"
                                  : campaign.closeReason === "SCHEDULED"
                                    ? "Ended on schedule"
                                    : "Close reason not recorded"}
                              </span>
                            )}
                            <span className="text-xs text-copy-muted">{reviewLabel(campaign.reviewStatus)}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-copy-primary">{campaign.submissionCount}</td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-copy-secondary">
                          {isUnfunded ? "—" : formatEtb(campaign.spentSantim)}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-copy-primary">
                          {isUnfunded ? "—" : formatEtb(remainingSantim)}
                        </td>
                        <td className="px-3 py-3.5">
                          {isUnfunded ? (
                            <span className="inline-flex items-center rounded-md bg-brand-dim px-2 py-0.5 text-xs font-semibold text-brand">
                              Community (Unfunded)
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                                campaign.depositVerified
                                  ? "bg-state-success/10 text-state-success"
                                  : "bg-subtle text-copy-muted"
                              }`}
                            >
                              {campaign.depositVerified ? "Verified" : "Pending"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Copy report link for ${campaign.title}`} title="Copy public report link" onClick={() => void copyReport(campaign.publicReportToken)}>
                              <Clipboard aria-hidden="true" />
                            </Button>
                            <Button asChild type="button" variant="outline" size="sm">
                              <Link href={`/admin/campaigns/${campaign.id}`} target="_blank" rel="noopener noreferrer">
                                <Pencil aria-hidden="true" />
                                Manage
                                <ExternalLink className="size-3.5 text-copy-muted" aria-hidden="true" />
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}

            {/* Pagination Footer */}
            <div className="flex flex-col gap-3 border-t border-surface-border bg-subtle/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 text-xs text-copy-muted">
                <span>
                  Page <strong className="font-semibold text-copy-primary">{safePage}</strong> of{" "}
                  <strong className="font-semibold text-copy-primary">{totalPages}</strong>
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span>Rows</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => {
                      setPageSize(Number(value));
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger size="sm" aria-label="Rows per page" className="w-18">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
              </div>

              <nav aria-label="Campaign table pagination" className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(safePage - 1)}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Previous
                </Button>

                {pageNumbers.map((item, idx) =>
                  item === "ellipsis" ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-xs text-copy-muted" aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <Button
                      key={item}
                      type="button"
                      size="sm"
                      variant={item === safePage ? "default" : "outline"}
                      aria-current={item === safePage ? "page" : undefined}
                      onClick={() => setCurrentPage(item)}
                      className="min-w-8 px-2.5 tabular-nums"
                    >
                      {item}
                    </Button>
                  ),
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(safePage + 1)}
                >
                  Next
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </nav>
            </div>
          </>
        )}
      </section>
      )}

      {!campaignId && brands.length === 0 && !loading && (
        <p className="text-sm text-copy-muted">No brand workspaces exist yet. Campaign creation becomes available after a brand is registered.</p>
      )}
    </div>
  );
}
