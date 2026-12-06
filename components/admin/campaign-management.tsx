"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Check,
  Clipboard,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Send,
  WalletCards,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatEtb, formatEtbInput } from "@/lib/utils";

type CampaignStatus = "DRAFT" | "LIVE" | "SETTLING" | "CLOSED";
type ReviewStatus = "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED";
type CampaignType = "CLIPPING" | "MUSIC" | "LOGO" | "UGC";
type ModerationMode = "MANUAL" | "AUTO";
type SocialPlatform = "TIKTOK" | "INSTAGRAM" | "YOUTUBE";

type Person = { id: string; email: string | null; telegramUsername: string | null };

type Campaign = {
  id: string;
  brandId: string;
  title: string;
  brief: string;
  assetsUrl: string | null;
  coverImageUrl: string | null;
  type: CampaignType;
  status: CampaignStatus;
  moderationMode: ModerationMode;
  reviewStatus: ReviewStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  budgetSantim: number;
  spentSantim: number;
  cpmSantim: number | null;
  flatFeeSantim: number;
  minViews: number;
  capPerPostSantim: number | null;
  capPerCreatorSantim: number | null;
  minEtSharePct: number;
  maxSubsPerDay: number | null;
  categories: string[];
  languages: string[];
  platforms: SocialPlatform[];
  depositRefCode: string;
  publicReportToken: string;
  rightsConfirmedAt: string | null;
  endsAt: string;
  isFeatured: boolean;
  createdAt: string;
  brand: { id: string; name: string; owner: Person | null };
  submitter: Person | null;
  submissionCount: number;
  depositVerified: boolean;
};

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
  minEtSharePct: string;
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
const selectClass = "mt-1 h-9 w-full rounded-lg border border-surface-border bg-base px-3 text-sm text-copy-primary outline-none focus-visible:ring-2 focus-visible:ring-brand";

function defaultEndDate() {
  return toLocalInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
}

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
    minEtSharePct: "0",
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
    minEtSharePct: String(campaign.minEtSharePct),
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
  const result = await response.json() as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "The request could not be completed.");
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

export function CampaignManagement() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "NEEDS_REVIEW" | "PENDING_DEPOSIT" | "LIVE" | "CLOSED">("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CampaignForm>(emptyForm());
  const [reviewExplanation, setReviewExplanation] = useState("");
  const [depositReference, setDepositReference] = useState("");
  const [depositAmountEtb, setDepositAmountEtb] = useState("");
  const [depositMatched, setDepositMatched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selected = campaigns.find((campaign) => campaign.id === selectedId) ?? null;

  async function loadCampaigns() {
    try {
      const response = await requestJson("/api/admin/campaigns", "GET") as {
        campaigns: Campaign[];
        brands: BrandOption[];
      };
      setCampaigns(response.campaigns);
      setBrands(response.brands);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load campaigns.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void fetch("/api/admin/campaigns")
      .then(async (response) => {
        const result = await response.json() as { error?: string; campaigns?: Campaign[]; brands?: BrandOption[] };
        if (!response.ok) throw new Error(result.error ?? "Unable to load campaigns.");
        return result;
      })
      .then((result) => {
        if (!active) return;
        setCampaigns(result.campaigns ?? []);
        setBrands(result.brands ?? []);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load campaigns.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const needsReviewCount = campaigns.filter((c) => c.status === "DRAFT" && c.reviewStatus === "SUBMITTED").length;
    const pendingDepositCount = campaigns.filter((c) => c.status === "DRAFT" && !c.depositVerified).length;
    const liveCount = campaigns.filter((c) => c.status === "LIVE").length;
    const closedCount = campaigns.filter((c) => c.status === "CLOSED" || c.status === "SETTLING").length;

    const filteredCampaigns = campaigns.filter((campaign) => {
      if (statusFilter === "NEEDS_REVIEW" && !(campaign.status === "DRAFT" && campaign.reviewStatus === "SUBMITTED")) {
        return false;
      }
      if (statusFilter === "PENDING_DEPOSIT" && !(campaign.status === "DRAFT" && !campaign.depositVerified)) {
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
        (campaign.submitter?.email?.toLowerCase().includes(q) ?? false)
      );
    });

    return () => {
      active = false;
    };
  }, []);

  function startCreate() {
    setSelectedId(null);
    setForm({ ...emptyForm(brands[0]?.id ?? ""), endsAt: defaultEndDate() });
    setFormOpen(true);
    setNotice("");
    setError("");
  }

  function selectCampaign(campaign: Campaign) {
    setSelectedId(campaign.id);
    setForm(formFromCampaign(campaign));
    setFormOpen(false);
    setReviewExplanation("");
    setDepositReference(campaign.depositRefCode);
    setDepositAmountEtb(formatEtbInput(campaign.budgetSantim));
    setDepositMatched(false);
    setNotice("");
    setError("");
  }

  function updateForm<K extends keyof CampaignForm>(key: K, value: CampaignForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const budgetSantim = parseEtb(form.budgetEtb, "Budget");
      if (!budgetSantim || budgetSantim <= 0) throw new Error("Budget must be greater than zero.");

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
        minEtSharePct: Number(form.minEtSharePct),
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

      setNotice(selected ? "Campaign changes saved." : "Campaign created and submitted for review.");
      setFormOpen(false);
      await loadCampaigns();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save the campaign.");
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
      await requestJson(`/api/admin/campaigns/${selected.id}/review`, "POST", {
        status,
        explanation: reviewExplanation,
        rightsConfirmed: form.rightsConfirmed,
      });
      setNotice(`Campaign marked ${reviewLabel(status)}.`);
      setReviewExplanation("");
      await loadCampaigns();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Unable to review the campaign.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyDeposit() {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const amountSantim = parseEtb(depositAmountEtb, "Deposit amount");
      if (!amountSantim) throw new Error("Deposit amount must be greater than zero.");
      await requestJson(`/api/admin/campaigns/${selected.id}/verify-deposit`, "POST", {
        depositRefCode: depositReference,
        amountSantim,
      });
      setNotice("Bank deposit verified and recorded in the ledger.");
      await loadCampaigns();
    } catch (depositError) {
      setError(depositError instanceof Error ? depositError.message : "Unable to verify the deposit.");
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
      setNotice("Campaign published. Telegram broadcast is queued.");
      await loadCampaigns();
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Unable to publish the campaign.");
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
      setNotice("Campaign closed and settlement queued.");
      await loadCampaigns();
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : "Unable to close the campaign.");
    } finally {
      setBusy(false);
    }
  }

  async function copyReport(token: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/report/${token}`);
      setNotice("Public report link copied.");
      setError("");
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  }

  const needsReviewCount = campaigns.filter((c) => c.status === "DRAFT" && c.reviewStatus === "SUBMITTED").length;
  const pendingDepositCount = campaigns.filter((c) => c.status === "DRAFT" && !c.depositVerified).length;
  const liveCount = campaigns.filter((c) => c.status === "LIVE").length;
  const closedCount = campaigns.filter((c) => c.status === "CLOSED" || c.status === "SETTLING").length;

  const filteredCampaigns = campaigns.filter((campaign) => {
    if (statusFilter === "NEEDS_REVIEW" && !(campaign.status === "DRAFT" && campaign.reviewStatus === "SUBMITTED")) {
      return false;
    }
    if (statusFilter === "PENDING_DEPOSIT" && !(campaign.status === "DRAFT" && !campaign.depositVerified)) {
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
      (campaign.submitter?.email?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <h1 className="text-2xl font-bold">Campaigns</h1>
          <p className="mt-1 text-sm text-copy-secondary">Review submissions, verify funding, and manage live campaigns.</p>
        </div>
        <Button onClick={startCreate} disabled={brands.length === 0}>
          <Plus aria-hidden="true" />
          New campaign
        </Button>
      </header>

      {error && <p role="alert" className="rounded-lg border border-state-error/40 bg-state-error/10 px-3 py-2 text-sm text-state-error">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-state-success/40 bg-state-success/10 px-3 py-2 text-sm text-state-success">{notice}</p>}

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
                      <select className={selectClass} value={form.brandId} onChange={(event) => updateForm("brandId", event.target.value)} required>
                        <option value="">Select a brand</option>
                        {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                      </select>
                    </Field>
                  )}
                  <Field label="Campaign title">
                    <Input className={controlClass} value={form.title} onChange={(event) => updateForm("title", event.target.value)} required minLength={3} maxLength={120} />
                  </Field>
                  <Field label="Campaign type">
                    <select className={selectClass} value={form.type} onChange={(event) => updateForm("type", event.target.value as CampaignType)}>
                      <option value="CLIPPING">Clipping</option>
                      <option value="MUSIC">Music</option>
                      <option value="LOGO">Logo</option>
                      <option value="UGC">UGC</option>
                    </select>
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
                  <Field label="Budget (ETB)"><Input className={controlClass} type="number" min="0.01" step="0.01" value={form.budgetEtb} onChange={(event) => updateForm("budgetEtb", event.target.value)} required /></Field>
                  <Field label="CPM (ETB, optional)"><Input className={controlClass} type="number" min="0" step="0.01" value={form.cpmEtb} onChange={(event) => updateForm("cpmEtb", event.target.value)} /></Field>
                  <Field label="Flat fee per post (ETB)"><Input className={controlClass} type="number" min="0" step="0.01" value={form.flatFeeEtb} onChange={(event) => updateForm("flatFeeEtb", event.target.value)} required /></Field>
                  <Field label="Minimum views per post"><Input className={controlClass} type="number" min="1" step="1" value={form.minViews} onChange={(event) => updateForm("minViews", event.target.value)} required /></Field>
                  <Field label="Per-post cap (ETB, optional)"><Input className={controlClass} type="number" min="0.01" step="0.01" value={form.capPerPostEtb} onChange={(event) => updateForm("capPerPostEtb", event.target.value)} /></Field>
                  <Field label="Per-creator cap (ETB, optional)"><Input className={controlClass} type="number" min="0.01" step="0.01" value={form.capPerCreatorEtb} onChange={(event) => updateForm("capPerCreatorEtb", event.target.value)} /></Field>
                  <Field label="Minimum Ethiopia audience (%)"><Input className={controlClass} type="number" min="0" max="100" step="1" value={form.minEtSharePct} onChange={(event) => updateForm("minEtSharePct", event.target.value)} required /></Field>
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
                  <select className={selectClass} value={form.moderationMode} onChange={(event) => updateForm("moderationMode", event.target.value as ModerationMode)}>
                    <option value="MANUAL">Manual review (Admin approves each clip)</option>
                    <option value="AUTO">Auto-approve (Clips passing pre-checks start tracking immediately)</option>
                  </select>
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

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || (!selected && !form.brandId)}>
                {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
                {selected ? "Save changes" : "Create and submit"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            </div>
          </form>
        </section>
      )}

      {selected && !formOpen && (
        <section
          className="rounded-xl border border-surface-border bg-card p-5 shadow-sm"
          aria-labelledby="campaign-operations-title"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-border pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-copy-muted">{selected.brand.name} · {selected.type}</p>
                <Badge variant="outline" className={campaignStatusClass(selected.status)}>{selected.status}</Badge>
              </div>
              <h2 id="campaign-operations-title" className="mt-1 text-lg font-bold">{selected.title}</h2>
              <p className="mt-1 text-xs text-copy-secondary">
                Submitted by {selected.submitter?.email ?? selected.submitter?.telegramUsername ?? "Not recorded"}
                {selected.brand.owner && ` · Brand owner ${selected.brand.owner.email ?? selected.brand.owner.telegramUsername ?? "Telegram account"}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(true)} disabled={selected.status === "CLOSED" || selected.status === "SETTLING"}>
                <Pencil aria-hidden="true" />
                Edit campaign
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Close campaign panel" title="Close" onClick={() => setSelectedId(null)}>
                <X aria-hidden="true" />
              </Button>
            </div>
          </div>

          {selected.reviewNote && (
            <p className="mt-4 rounded-lg border border-state-warning/30 bg-state-warning/10 px-3 py-2 text-sm text-copy-secondary">
              Brand-visible review explanation: {selected.reviewNote}
            </p>
          )}

          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            {/* Step 1: Review */}
            {(() => {
              const reviewDone = selected.reviewStatus === "APPROVED";
              const reviewRejected = selected.reviewStatus === "REJECTED";
              const reviewNeedsAction = selected.reviewStatus === "SUBMITTED" && selected.status === "DRAFT";
              return (
                <section
                  className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 transition-colors ${
                    reviewDone
                      ? "border-state-success/30 bg-state-success/5"
                      : reviewRejected
                        ? "border-state-error/30 bg-state-error/5"
                        : reviewNeedsAction
                          ? "border-brand/40 bg-brand-dim/15"
                          : "border-surface-border bg-base"
                  }`}
                  aria-labelledby="review-heading"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                            reviewDone
                              ? "bg-state-success text-white"
                              : reviewNeedsAction
                                ? "bg-brand text-on-brand"
                                : "bg-subtle text-copy-secondary"
                          }`}
                        >
                          {reviewDone ? <Check className="size-3.5" aria-hidden="true" /> : "1"}
                        </span>
                        <h3 id="review-heading" className="text-sm font-bold text-copy-primary">Review</h3>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          reviewDone
                            ? "border-state-success/40 bg-state-success/10 text-state-success"
                            : reviewRejected
                              ? "border-state-error/40 bg-state-error/10 text-state-error"
                              : "border-surface-border text-copy-muted"
                        }
                      >
                        {reviewLabel(selected.reviewStatus)}
                      </Badge>
                    </div>

                    {reviewNeedsAction ? (
                      <div className="mt-3 space-y-3">
                        <Field label="Brand-visible review explanation">
                          <Textarea className={controlClass} rows={3} maxLength={1000} value={reviewExplanation} onChange={(event) => setReviewExplanation(event.target.value)} placeholder="This explanation is shared with the brand for every decision." required />
                        </Field>
                        <label className="flex items-start gap-2 text-xs text-copy-secondary">
                          <input className="mt-0.5 accent-brand" type="checkbox" checked={form.rightsConfirmed} onChange={(event) => updateForm("rightsConfirmed", event.target.checked)} />
                          Rights and ownership have been checked.
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" size="sm" onClick={() => void reviewCampaign("APPROVED")} disabled={busy || !reviewExplanation.trim()}><Check aria-hidden="true" />Approve</Button>
                          <Button type="button" variant="outline" size="sm" onClick={() => void reviewCampaign("CHANGES_REQUESTED")} disabled={busy || !reviewExplanation.trim()}><Pencil aria-hidden="true" />Request changes</Button>
                          <Button type="button" variant="destructive" size="sm" onClick={() => void reviewCampaign("REJECTED")} disabled={busy || !reviewExplanation.trim()}><X aria-hidden="true" />Reject</Button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-copy-secondary">
                        {reviewLabel(selected.reviewStatus)}
                        {selected.reviewedAt ? ` · ${new Date(selected.reviewedAt).toLocaleDateString("en-ET")}` : ""}
                      </p>
                    )}
                  </div>
                </section>
              );
            })()}

            {/* Step 2: Bank deposit */}
            {(() => {
              const depositDone = selected.depositVerified;
              const depositNeedsAction = !depositDone && selected.status === "DRAFT";
              return (
                <section
                  className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 transition-colors ${
                    depositDone
                      ? "border-state-success/30 bg-state-success/5"
                      : depositNeedsAction
                        ? "border-brand/40 bg-brand-dim/15"
                        : "border-surface-border bg-base"
                  }`}
                  aria-labelledby="funding-heading"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                            depositDone
                              ? "bg-state-success text-white"
                              : depositNeedsAction
                                ? "bg-brand text-on-brand"
                                : "bg-subtle text-copy-secondary"
                          }`}
                        >
                          {depositDone ? <Check className="size-3.5" aria-hidden="true" /> : "2"}
                        </span>
                        <h3 id="funding-heading" className="text-sm font-bold text-copy-primary">Bank deposit</h3>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          depositDone
                            ? "border-state-success/40 bg-state-success/10 text-state-success"
                            : "border-surface-border text-copy-muted"
                        }
                      >
                        {depositDone ? "Verified" : "Pending"}
                      </Badge>
                    </div>

                    {depositDone ? (
                      <div className="mt-3 space-y-1">
                        <p className="text-base font-bold tabular-nums text-copy-primary">{formatEtb(selected.budgetSantim)}</p>
                        <p className="text-xs text-copy-secondary">
                          Recorded against <span className="font-mono font-medium text-copy-primary">{selected.depositRefCode}</span>
                        </p>
                      </div>
                    ) : depositNeedsAction ? (
                      <div className="mt-3 space-y-3">
                        <Field label="Campaign deposit reference">
                          <Input className={controlClass} value={depositReference || selected.depositRefCode} onChange={(event) => setDepositReference(event.target.value)} />
                        </Field>
                        <Field label="Confirmed bank amount (ETB)">
                          <Input className={controlClass} type="number" min="0.01" step="0.01" value={depositAmountEtb || formatEtbInput(selected.budgetSantim)} onChange={(event) => setDepositAmountEtb(event.target.value)} />
                        </Field>
                        <label className="flex items-start gap-2 text-xs text-copy-secondary">
                          <input className="mt-0.5 accent-brand" type="checkbox" checked={depositMatched} onChange={(event) => setDepositMatched(event.target.checked)} />
                          I matched this transfer to the campaign reference and amount.
                        </label>
                        <Button type="button" variant="outline" size="sm" onClick={() => void verifyDeposit()} disabled={busy || !depositMatched}>
                          <WalletCards aria-hidden="true" />Verify deposit
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-copy-muted">Deposit verification is available while the campaign is a draft.</p>
                    )}
                  </div>
                </section>
              );
            })()}

            {/* Step 3: Publishing */}
            {(() => {
              const isLive = selected.status === "LIVE";
              const readyToPublish =
                selected.status === "DRAFT" &&
                selected.reviewStatus === "APPROVED" &&
                Boolean(selected.rightsConfirmedAt) &&
                selected.depositVerified;
              return (
                <section
                  className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 transition-colors ${
                    isLive
                      ? "border-state-success/30 bg-state-success/5"
                      : readyToPublish
                        ? "border-brand/40 bg-brand-dim/15"
                        : "border-surface-border bg-base"
                  }`}
                  aria-labelledby="publish-heading"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                            isLive
                              ? "bg-state-success text-white"
                              : readyToPublish
                                ? "bg-brand text-on-brand"
                                : "bg-subtle text-copy-secondary"
                          }`}
                        >
                          {isLive ? <Check className="size-3.5" aria-hidden="true" /> : "3"}
                        </span>
                        <h3 id="publish-heading" className="text-sm font-bold text-copy-primary">Publishing</h3>
                      </div>
                      <Badge variant="outline" className={campaignStatusClass(selected.status)}>{selected.status}</Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${selected.rightsConfirmedAt ? "bg-state-success/10 text-state-success" : "bg-subtle text-copy-muted"}`}>
                        {selected.rightsConfirmedAt ? <Check className="size-3" aria-hidden="true" /> : null}
                        Rights {selected.rightsConfirmedAt ? "confirmed" : "pending"}
                      </span>
                      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${selected.depositVerified ? "bg-state-success/10 text-state-success" : "bg-subtle text-copy-muted"}`}>
                        {selected.depositVerified ? <Check className="size-3" aria-hidden="true" /> : null}
                        Deposit {selected.depositVerified ? "verified" : "pending"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4">
                    {selected.status === "DRAFT" ? (
                      <Button type="button" className="w-full" onClick={() => void publishCampaign()} disabled={busy || !readyToPublish}>
                        {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
                        Publish and alert creators
                      </Button>
                    ) : isLive ? (
                      <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => void closeCampaign()} disabled={busy}>
                        {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <X aria-hidden="true" />}
                        Close and settle
                      </Button>
                    ) : null}
                  </div>
                </section>
              );
            })()}
          </div>
        </section>
      )}

      <section aria-labelledby="campaign-list-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="campaign-list-title" className="text-lg font-bold">Campaign register</h2>
            <p className="text-xs text-copy-muted">{filteredCampaigns.length} of {campaigns.length} {campaigns.length === 1 ? "campaign" : "campaigns"}</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-copy-muted" aria-hidden="true" />
            <Input
              className={`${controlClass} pl-9`}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search campaign or brand..."
              aria-label="Search campaigns"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {([
            { id: "ALL", label: "All", count: campaigns.length },
            { id: "NEEDS_REVIEW", label: "Needs review", count: needsReviewCount },
            { id: "PENDING_DEPOSIT", label: "Pending deposit", count: pendingDepositCount },
            { id: "LIVE", label: "Live", count: liveCount },
            { id: "CLOSED", label: "Closed", count: closedCount },
          ] as const).map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={statusFilter === tab.id ? "default" : "outline"}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
              <span className="ml-1.5 rounded-full bg-black/10 px-1.5 py-0.5 text-[11px] tabular-nums dark:bg-white/10">
                {tab.count}
              </span>
            </Button>
          ))}
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-copy-muted">Loading campaigns…</p>
        ) : filteredCampaigns.length === 0 ? (
          <p className="border-y border-surface-border py-10 text-center text-sm text-copy-muted">No campaigns match the current filter.</p>
        ) : (
          <div className="overflow-x-auto border-y border-surface-border">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-subtle text-xs uppercase text-copy-muted">
                <tr>
                  <th className="px-3 py-3 font-semibold">Campaign / brand</th>
                  <th className="px-3 py-3 font-semibold">Submitter</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Submissions</th>
                  <th className="px-3 py-3 text-right font-semibold">Spent</th>
                  <th className="px-3 py-3 text-right font-semibold">Remaining</th>
                  <th className="px-3 py-3 font-semibold">Funding</th>
                  <th className="px-3 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredCampaigns.map((campaign) => (
                  <tr key={campaign.id} className={selectedId === campaign.id ? "bg-brand-dim/40" : "hover:bg-subtle/60"}>
                    <td className="max-w-64 px-3 py-3">
                      <p className="truncate font-semibold text-copy-primary">{campaign.title}</p>
                      <p className="mt-0.5 truncate text-xs text-copy-muted">{campaign.brand.name}</p>
                    </td>
                    <td className="max-w-48 px-3 py-3 text-xs text-copy-secondary">
                      <span className="block truncate">{campaign.submitter?.email ?? (campaign.submitter?.telegramUsername ? `@${campaign.submitter.telegramUsername}` : "Not recorded")}</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1.5">
                        <Badge variant="outline" className={campaignStatusClass(campaign.status)}>{campaign.status}</Badge>
                        <span className="text-xs text-copy-muted">{reviewLabel(campaign.reviewStatus)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{campaign.submissionCount}</td>
                    <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatEtb(campaign.spentSantim)}</td>
                    <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">{formatEtb(Math.max(0, campaign.budgetSantim - campaign.spentSantim))}</td>
                    <td className="px-3 py-3">
                      <span className={campaign.depositVerified ? "text-xs font-semibold text-state-success" : "text-xs text-copy-muted"}>
                        {campaign.depositVerified ? "Verified" : "Pending"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Copy report link for ${campaign.title}`} title="Copy public report link" onClick={() => void copyReport(campaign.publicReportToken)}>
                          <Clipboard aria-hidden="true" />
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => selectCampaign(campaign)}>
                          <Pencil aria-hidden="true" />
                          Manage
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {brands.length === 0 && !loading && (
        <p className="text-sm text-copy-muted">No brand workspaces exist yet. Campaign creation becomes available after a brand is registered.</p>
      )}
    </div>
  );
}