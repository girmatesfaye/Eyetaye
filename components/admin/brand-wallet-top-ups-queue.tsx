"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock3,
  ExternalLink,
  ImageIcon,
  LoaderCircle,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatTransferChannelLabel,
  isSafeHttpUrl,
  VERIFICATION_METHODS,
} from "@/lib/brand/transfer-proof";
import { formatEtb } from "@/lib/utils";

type Item = {
  id: string;
  amountSantim: number;
  referenceCode: string;
  bankTransactionId: string | null;
  channel: string | null;
  receiptUrl: string | null;
  bankReceiptLookupUrl?: string | null;
  senderName: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
  brand: { id: string; name: string };
  campaign: null | {
    id: string;
    title: string;
    brief: string;
    type: string;
    moderationMode?: string;
    budgetSantim: number;
    cpmSantim: number | null;
    flatFeeSantim: number;
    minViews: number;
    capPerPostSantim: number | null;
    capPerCreatorSantim: number | null;
    maxSubsPerDay: number | null;
    platforms: string[];
    categories: string[];
    languages: string[];
    assetsUrl: string | null;
    exampleVideoUrl: string | null;
    coverImageUrl: string | null;
    dosRules: string[];
    dontsRules: string[];
    requiresBioLink: boolean;
    bioLinkUrl: string | null;
    references: Array<{ id: string; label: string; url: string; position: number }>;
    rightsConfirmedAt: string | null;
    endsAt: string;
    status: string;
    reviewStatus: string;
  };
};

// Presents submitted wallet funding beside campaign content and performs the admin's combined review.
export function BrandWalletTopUpsQueue({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [methods, setMethods] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    const query = campaignId ? "?campaignId=" + encodeURIComponent(campaignId) : "";
    const response = await fetch("/api/admin/brand-wallet/top-ups" + query);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load funding requests.");
    setItems(data.topUps ?? []);
  }, [campaignId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh()
        .catch((error) =>
          toast.error(error instanceof Error ? error.message : "Could not load funding requests."),
        )
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function act(item: Item, action: string, campaignDecision?: string) {
    setBusyId(item.id);
    try {
      const response = await fetch(
        "/api/admin/brand-wallet/top-ups/" + encodeURIComponent(item.id) + "/review",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            verificationMethod: methods[item.id] ?? "MANUAL_CHECK",
            ...(campaignDecision ? { campaignDecision } : {}),
            ...(notes[item.id] ? { campaignNote: notes[item.id] } : {}),
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update funding request.");
      toast.success(
        data.publishedCampaignId
          ? "Payment verified and campaign approved and launched."
          : action === "VERIFY"
            ? "Payment verified and Brand Credit added."
            : "Funding request updated.",
      );
      if (campaignId && action === "VERIFY") {
        router.replace("/admin/campaigns/" + encodeURIComponent(campaignId));
        router.refresh();
        return;
      }
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update funding request.");
    } finally {
      setBusyId("");
    }
  }

  if (loading) {
    return <p className="p-6 text-sm text-copy-muted">Loading funding requests…</p>;
  }

  // Focused single-campaign review layout with banner when opened from /admin/campaigns/[id].
  if (campaignId && items.length === 1 && items[0].campaign) {
    const item = items[0];
    const campaign = item.campaign!;
    const coverUrl =
      campaign.coverImageUrl &&
      (isSafeHttpUrl(campaign.coverImageUrl) || campaign.coverImageUrl.startsWith("/"))
        ? campaign.coverImageUrl
        : null;
    const endFormatted = new Date(campaign.endsAt).toLocaleString("en-ET", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/campaigns"
            className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-copy-secondary transition-colors hover:text-brand"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to campaigns
          </Link>
        </div>

        {/* Campaign Banner */}
        <header className="relative flex min-h-[235px] w-full flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-surface-border bg-midnight sm:min-h-[260px]">
          {coverUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={coverUrl} alt={campaign.title} className="absolute inset-0 size-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#1A3321] via-[#1B212A] to-[#101318]">
              <div
                className="absolute -right-16 -top-16 size-64 rounded-full bg-brand/25 blur-3xl"
                aria-hidden="true"
              />
              <div className="absolute bottom-5 right-6 hidden items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/75 backdrop-blur-md sm:inline-flex">
                <ImageIcon className="size-3.5" aria-hidden="true" />
                No cover banner uploaded
              </div>
            </div>
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/25"
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="rounded-lg border-transparent bg-state-warning px-2.5 py-1 text-xs font-semibold text-white">
                Payment &amp; review pending
              </Badge>
              <span className="rounded-lg bg-black/60 px-2.5 py-1 text-xs font-semibold capitalize text-white backdrop-blur-sm">
                {campaign.type.toLowerCase()}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-sm">
              <Clock3 className="size-3.5 text-white/80" aria-hidden="true" />
              Ends {endFormatted}
            </span>
          </div>
          <div className="relative z-10 p-5 pt-2 sm:p-7 sm:pt-4">
            <p className="text-xs font-medium text-white/90 sm:text-sm">
              {item.brand.name}
              <span className="mx-2 text-white/45" aria-hidden="true">
                /
              </span>
              <span className="text-white/80">Top-up {formatEtb(item.amountSantim)}</span>
            </p>
            <h1 className="mt-1.5 max-w-3xl break-words text-2xl font-bold tracking-tight text-white drop-shadow-sm sm:text-3xl">
              {campaign.title}
            </h1>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
          {/* Left: Campaign brief & rules */}
          <div className="min-w-0 space-y-6">
            <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold text-copy-primary">What creators see</h2>
                <p className="mt-2.5 max-w-[68ch] whitespace-pre-wrap text-[15px] leading-7 text-copy-secondary">
                  {campaign.brief}
                </p>
              </div>

              {(campaign.dosRules.length > 0 || campaign.dontsRules.length > 0) && (
                <div className="grid gap-4 border-t border-border-subtle pt-5 sm:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold text-state-success">Do</h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-copy-secondary">
                      {campaign.dosRules.map((rule, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-state-success" aria-hidden="true" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-state-error">Don&apos;t</h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-copy-secondary">
                      {campaign.dontsRules.map((rule, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <X className="mt-0.5 size-4 shrink-0 text-state-error" aria-hidden="true" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold text-copy-primary">Targeting &amp; payout rules</h2>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-copy-muted">Platforms</dt>
                  <dd className="mt-1 font-medium text-copy-primary">
                    {campaign.platforms.join(", ") || "All platforms"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-copy-muted">Budget</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-copy-primary">
                    {formatEtb(campaign.budgetSantim)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-copy-muted">Categories</dt>
                  <dd className="mt-1 font-medium text-copy-primary">
                    {campaign.categories.join(", ") || "Any"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-copy-muted">Languages</dt>
                  <dd className="mt-1 font-medium text-copy-primary">
                    {campaign.languages.join(", ") || "Any"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-copy-muted">Payout rate</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-copy-primary">
                    {campaign.cpmSantim
                      ? `${formatEtb(campaign.cpmSantim)} / 1K views`
                      : `${formatEtb(campaign.flatFeeSantim)} / post`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-copy-muted">Content rights</dt>
                  <dd className="mt-1 font-medium text-copy-primary">
                    {campaign.rightsConfirmedAt ? "Confirmed by brand" : "Not confirmed"}
                  </dd>
                </div>
              </dl>

              {(campaign.assetsUrl ||
                campaign.exampleVideoUrl ||
                coverUrl ||
                campaign.references.length > 0) && (
                <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-4">
                  {campaign.assetsUrl && isSafeHttpUrl(campaign.assetsUrl) && (
                    <a
                      href={campaign.assetsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary hover:border-brand hover:text-brand"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      Brand assets
                    </a>
                  )}
                  {campaign.exampleVideoUrl && isSafeHttpUrl(campaign.exampleVideoUrl) && (
                    <a
                      href={campaign.exampleVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary hover:border-brand hover:text-brand"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      Example video
                    </a>
                  )}
                  {campaign.references.map((reference) =>
                    isSafeHttpUrl(reference.url) ? (
                      <a
                        key={reference.id}
                        href={reference.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary hover:border-brand hover:text-brand"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        {reference.label || reference.url}
                      </a>
                    ) : null,
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Right: Combined Payment & Campaign Approval Rail */}
          <aside className="min-w-0 space-y-5">
            <section className="rounded-2xl border border-brand/40 bg-surface p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-copy-primary">Verify &amp; launch</h2>
                  <p className="mt-1 text-xs text-copy-muted">
                    Confirm the bank transfer to credit the brand and launch together.
                  </p>
                </div>
                <span className="font-bold tabular-nums text-copy-primary">
                  {formatEtb(item.amountSantim)}
                </span>
              </div>

              <div className="space-y-2.5 rounded-xl border border-border-subtle bg-base p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-copy-muted">Channel</span>
                  <span className="font-semibold text-copy-primary">
                    {item.channel ? formatTransferChannelLabel(item.channel) : "Not specified"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-copy-muted">Transaction ID</span>
                  <span className="font-semibold tabular-nums text-copy-primary">
                    {item.bankTransactionId ?? "Not submitted"}
                  </span>
                </div>
                {item.senderName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-copy-muted">Sender</span>
                    <span className="font-semibold text-copy-primary">{item.senderName}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {item.bankReceiptLookupUrl && (
                    <Button asChild type="button" variant="outline" size="sm">
                      <a
                        href={item.bankReceiptLookupUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        Bank portal
                      </a>
                    </Button>
                  )}
                  {isSafeHttpUrl(item.receiptUrl) && (
                    <Button asChild type="button" variant="outline" size="sm">
                      <a href={item.receiptUrl!} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        View receipt
                      </a>
                    </Button>
                  )}
                </div>
              </div>

              <label className="block text-xs font-semibold text-copy-secondary">
                Verification method
                <select
                  className="mt-1 h-9 w-full rounded-lg border border-surface-border bg-base px-3 text-sm font-normal text-copy-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  value={methods[item.id] ?? "MANUAL_CHECK"}
                  onChange={(event) =>
                    setMethods((current) => ({ ...current, [item.id]: event.target.value }))
                  }
                >
                  {VERIFICATION_METHODS.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </label>

              <Button
                className="w-full"
                disabled={busyId === item.id}
                onClick={() => void act(item, "VERIFY", "APPROVED")}
              >
                {busyId === item.id ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="size-4" aria-hidden="true" />
                )}
                {busyId === item.id ? "Saving…" : "Verify payment & approve"}
              </Button>

              <details className="border-t border-border-subtle pt-3">
                <summary className="cursor-pointer text-xs font-semibold text-copy-secondary hover:text-copy-primary">
                  Request changes or reject
                </summary>
                <div className="mt-3 space-y-2.5">
                  <label className="block text-xs font-semibold text-copy-secondary">
                    Note for the brand
                    <Input
                      className="mt-1"
                      value={notes[item.id] ?? ""}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                      }
                      placeholder="Explain what needs clarification or fixing"
                    />
                  </label>
                  <div className="grid gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void act(item, "NEEDS_CLARIFICATION")}
                    >
                      Request payment clarification
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void act(item, "VERIFY", "CHANGES_REQUESTED")}
                    >
                      Verify payment &amp; request content changes
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void act(item, "REJECTED")}
                    >
                      Reject payment proof
                    </Button>
                  </div>
                </div>
              </details>
            </section>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-5">
      <header className="space-y-2">
        {campaignId ? (
          <Link
            href="/admin/campaigns"
            className="text-sm font-semibold text-copy-secondary hover:text-brand"
          >
            Back to campaigns
          </Link>
        ) : null}
        <h1 className="text-2xl font-bold">
          {campaignId ? "Review campaign & payment" : "Brand funding review"}
        </h1>
        <p className="mt-1 text-sm text-copy-secondary">
          {campaignId
            ? "Review the campaign and verify its payment together."
            : "Verify each bank transfer. Linked campaign content is shown in the same review."}
        </p>
      </header>
      {items.length === 0 ? (
        <section className="rounded-2xl border border-surface-border bg-surface p-8 text-center text-sm text-copy-secondary">
          No submitted wallet top-ups are waiting for review.
        </section>
      ) : (
        items.map((item) => (
          <article
            key={item.id}
            className="space-y-5 rounded-2xl border border-surface-border bg-surface p-5"
          >
            <header className="flex flex-wrap items-start justify-between gap-3">
              <section>
                <h2 className="text-lg font-bold">{item.brand.name}</h2>
                <p className="text-sm text-copy-secondary">
                  Wallet top-up · {item.status.replaceAll("_", " ")} ·{" "}
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </section>
              <p className="font-mono text-xl font-bold tabular-nums">
                {formatEtb(item.amountSantim)}
              </p>
            </header>
            <section className="grid gap-4 rounded-xl bg-subtle p-4 sm:grid-cols-2">
              <p className="text-sm">
                <strong className="text-copy-muted">Reference: </strong>
                <strong className="font-mono">{item.referenceCode}</strong>
              </p>
              <p className="text-sm">
                <strong className="text-copy-muted">Transaction: </strong>
                <strong className="font-mono">
                  {item.bankTransactionId ?? "Not submitted"}
                </strong>
              </p>
              <p className="text-sm">
                <strong className="text-copy-muted">Channel: </strong>
                {item.channel ? formatTransferChannelLabel(item.channel) : "—"}
              </p>
              <p className="text-sm">
                <strong className="text-copy-muted">Sender: </strong>
                {item.senderName || "Not provided"}
              </p>
              {item.receiptUrl ? (
                <p className="text-sm">
                  <a
                    className="font-semibold text-brand underline"
                    href={item.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View receipt
                  </a>
                </p>
              ) : (
                <p className="text-sm text-copy-muted">No receipt attached</p>
              )}
            </section>
            {item.campaign ? (
              <section className="space-y-3 border-t border-surface-border pt-4">
                <header>
                  <h3 className="text-base font-bold">
                    Campaign content: {item.campaign.title}
                  </h3>
                  <p className="text-sm text-copy-secondary">
                    {item.campaign.type} · {item.campaign.reviewStatus.replaceAll("_", " ")}
                  </p>
                </header>
                <p className="whitespace-pre-wrap text-sm">{item.campaign.brief}</p>
                <p className="text-sm text-copy-secondary">
                  {item.campaign.platforms.join(", ")} · {formatEtb(item.campaign.budgetSantim)}{" "}
                  budget · Rights{" "}
                  {item.campaign.rightsConfirmedAt ? "confirmed" : "not confirmed"}
                </p>
                <details className="rounded-xl border border-surface-border bg-base">
                  <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-brand">
                    Full campaign details
                  </summary>
                  <section className="space-y-3 border-t border-surface-border p-3">
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <p>
                        <dt className="inline text-copy-muted">Categories: </dt>
                        <dd className="inline">
                          {item.campaign.categories.join(", ") || "Any"}
                        </dd>
                      </p>
                      <p>
                        <dt className="inline text-copy-muted">Languages: </dt>
                        <dd className="inline">
                          {item.campaign.languages.join(", ") || "Any"}
                        </dd>
                      </p>
                    </dl>
                    <ul className="flex flex-wrap gap-3 text-sm">
                      {item.campaign.assetsUrl ? (
                        <li>
                          <a
                            className="text-brand underline"
                            href={item.campaign.assetsUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Brand assets
                          </a>
                        </li>
                      ) : null}
                      {item.campaign.exampleVideoUrl ? (
                        <li>
                          <a
                            className="text-brand underline"
                            href={item.campaign.exampleVideoUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Example video
                          </a>
                        </li>
                      ) : null}
                      {item.campaign.coverImageUrl ? (
                        <li>
                          <a
                            className="text-brand underline"
                            href={item.campaign.coverImageUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Cover image
                          </a>
                        </li>
                      ) : null}
                    </ul>
                    {item.campaign.references.length ? (
                      <section>
                        <h4 className="text-sm font-semibold">Reference materials</h4>
                        <ul className="list-inside list-disc text-sm">
                          {item.campaign.references.map((reference) => (
                            <li key={reference.id}>
                              <a
                                className="text-brand underline"
                                href={reference.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {reference.label || reference.url}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <p>
                        <dt className="inline text-copy-muted">CPM: </dt>
                        <dd className="inline">
                          {item.campaign.cpmSantim ? formatEtb(item.campaign.cpmSantim) : "—"}
                        </dd>
                      </p>
                      <p>
                        <dt className="inline text-copy-muted">Fixed pay: </dt>
                        <dd className="inline">{formatEtb(item.campaign.flatFeeSantim)}</dd>
                      </p>
                      <p>
                        <dt className="inline text-copy-muted">Maximum per post: </dt>
                        <dd className="inline">
                          {item.campaign.capPerPostSantim
                            ? formatEtb(item.campaign.capPerPostSantim)
                            : "No limit"}
                        </dd>
                      </p>
                      <p>
                        <dt className="inline text-copy-muted">Maximum per creator: </dt>
                        <dd className="inline">
                          {item.campaign.capPerCreatorSantim
                            ? formatEtb(item.campaign.capPerCreatorSantim)
                            : "No limit"}
                        </dd>
                      </p>
                      <p>
                        <dt className="inline text-copy-muted">Ends: </dt>
                        <dd className="inline">
                          {new Date(item.campaign.endsAt).toLocaleDateString()}
                        </dd>
                      </p>
                      <p>
                        <dt className="inline text-copy-muted">Bio link: </dt>
                        <dd className="inline">
                          {item.campaign.requiresBioLink
                            ? item.campaign.bioLinkUrl
                            : "Not required"}
                        </dd>
                      </p>
                    </dl>
                    <section className="grid gap-4 sm:grid-cols-2">
                      <section>
                        <h4 className="text-sm font-semibold text-state-success">Do</h4>
                        <ul className="list-inside list-disc text-sm">
                          {item.campaign.dosRules.map((rule, index) => (
                            <li key={index}>{rule}</li>
                          ))}
                        </ul>
                      </section>
                      <section>
                        <h4 className="text-sm font-semibold text-state-error">Don’t</h4>
                        <ul className="list-inside list-disc text-sm">
                          {item.campaign.dontsRules.map((rule, index) => (
                            <li key={index}>{rule}</li>
                          ))}
                        </ul>
                      </section>
                    </section>
                  </section>
                </details>
              </section>
            ) : (
              <p className="text-sm text-copy-secondary">
                No campaign is linked; verification adds reusable Brand Credit to the wallet.
              </p>
            )}
            <details className="rounded-xl border border-surface-border">
              <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
                Verification details and other actions
              </summary>
              <section className="grid gap-3 border-t border-surface-border p-3 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-semibold">
                  Verification method
                  <select
                    className="h-10 w-full rounded-xl border border-surface-border bg-base px-3"
                    value={methods[item.id] ?? "MANUAL_CHECK"}
                    onChange={(event) =>
                      setMethods((current) => ({ ...current, [item.id]: event.target.value }))
                    }
                  >
                    {VERIFICATION_METHODS.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-semibold">
                  Note for the brand
                  <Input
                    value={notes[item.id] ?? ""}
                    onChange={(event) =>
                      setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                    }
                    placeholder="Needed for clarification or requested changes"
                  />
                </label>
                <Button
                  variant="outline"
                  disabled={busyId === item.id}
                  onClick={() => void act(item, "NEEDS_CLARIFICATION")}
                >
                  Request payment clarification
                </Button>
                <Button
                  variant="outline"
                  disabled={!item.campaign || busyId === item.id}
                  onClick={() => void act(item, "VERIFY", "CHANGES_REQUESTED")}
                >
                  Verify &amp; request content changes
                </Button>
                <Button
                  variant="destructive"
                  disabled={busyId === item.id}
                  onClick={() => void act(item, "REJECTED")}
                >
                  Reject payment proof
                </Button>
              </section>
            </details>
            <footer className="flex flex-wrap gap-2">
              <Button
                disabled={busyId === item.id}
                onClick={() =>
                  void act(item, "VERIFY", item.campaign ? "APPROVED" : undefined)
                }
              >
                {busyId === item.id
                  ? "Saving…"
                  : item.campaign
                    ? "Verify & approve campaign"
                    : "Verify funds"}
              </Button>
            </footer>
          </article>
        ))
      )}
    </section>
  );
}
