import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, Download, MapPin, X } from "lucide-react";
import { CampaignCountdown } from "@/components/campaigns/campaign-countdown";
import { ClipSubmissionDialog } from "@/components/campaigns/clip-submission-dialog";
import { getSession } from "@/lib/auth/server";
import { getPublicCampaignDetails, isTransientDatabaseConnectionError } from "@/lib/campaigns/public";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";

function safeAssetUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function examplePayout(campaign: NonNullable<Awaited<ReturnType<typeof getPublicCampaignDetails>>>) {
  let amount = campaign.flatFeeSantim + (campaign.cpmSantim ?? 0) * 10;
  if (campaign.capPerPostSantim !== null) amount = Math.min(amount, campaign.capPerPostSantim);
  return amount;
}

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-72 animate-pulse rounded-2xl bg-subtle/60" aria-hidden="true" />}>
      <CampaignDetailContent params={params} />
    </Suspense>
  );
}

async function CampaignDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, session] = await Promise.all([params, getSession()]);
  const creatorId = session?.role === "CREATOR" ? session.userId : undefined;
  const isCreator = Boolean(creatorId);
  let campaign: Awaited<ReturnType<typeof getPublicCampaignDetails>> | null;
  try {
    campaign = await getPublicCampaignDetails(id, creatorId);
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) throw error;
    return (
      <section role="status" className="mx-auto max-w-xl border-y border-warning/40 bg-warning/10 px-5 py-12 text-center">
        <h1 className="text-xl font-bold text-copy-primary">Campaign details are temporarily unavailable</h1>
        <p className="mt-2 text-sm leading-6 text-copy-secondary">We couldn&apos;t reach the campaign service. Please try again in a moment.</p>
        <a href={`/campaigns/${encodeURIComponent(id)}`} className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Try again</a>
      </section>
    );
  }
  if (!campaign) notFound();

  const creator = creatorId
    ? await prisma.user.findUnique({
        where: { id: creatorId },
        select: {
          telebirrPhone: true,
          socialAccounts: {
            where: { isActive: true },
            select: { id: true, platform: true, handle: true },
          },
        },
      })
    : null;

  const assetUrl = safeAssetUrl(campaign.assetsUrl);
  const urgent = campaign.remainingBudgetPercent < 25;

  return (
    <div className="space-y-7 pb-8">
      <Link href="/discover" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-copy-secondary hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All campaigns
      </Link>

      <header className="space-y-4 border-b border-surface-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-brand-dim px-2.5 py-1 text-xs font-bold capitalize text-brand">{campaign.type.toLowerCase()}</span>
          {campaign.categories.map((category) => (
            <span key={category} className="rounded-xl border border-surface-border px-2.5 py-1 text-xs font-medium text-copy-secondary">{category}</span>
          ))}
          {urgent && <span className="rounded-xl bg-warning/15 px-2.5 py-1 text-xs font-bold text-warning">Less than 25% of budget left</span>}
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 max-w-3xl">
            <p className="text-sm font-semibold text-copy-muted">{campaign.brand.name}</p>
            <h1 className="mt-2 break-words text-2xl font-bold leading-tight text-copy-primary sm:text-4xl">{campaign.title}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-sm text-copy-secondary">
            <span>Time left</span>
            <CampaignCountdown endsAt={campaign.endsAt.toISOString()} />
          </div>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="brief-heading" className="space-y-3">
            <h2 id="brief-heading" className="text-xl font-bold text-copy-primary">Campaign brief</h2>
            <div className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6">
              <p className="whitespace-pre-wrap text-sm leading-7 text-copy-secondary">{campaign.brief}</p>
            </div>
          </section>

          <section aria-labelledby="directions-heading" className="space-y-3">
            <h2 id="directions-heading" className="text-xl font-bold text-copy-primary">Do&apos;s &amp; Don&apos;ts</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-surface-border bg-surface p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary"><Check className="size-4 text-success" aria-hidden="true" /> Do</h3>
                <p className="mt-2 text-sm leading-6 text-copy-secondary">Follow the campaign brief and the requirements listed here.</p>
              </div>
              <div className="rounded-2xl border border-surface-border bg-surface p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary"><X className="size-4 text-error" aria-hidden="true" /> Don’t</h3>
                <p className="mt-2 text-sm leading-6 text-copy-secondary">Use claims or assets that the brief does not approve.</p>
              </div>
            </div>
          </section>

          {campaign.languages.length > 0 && (
            <section aria-labelledby="languages-heading" className="space-y-3">
              <h2 id="languages-heading" className="text-xl font-bold text-copy-primary">Content languages</h2>
              <div className="flex flex-wrap gap-2">
                {campaign.languages.map((language) => <span key={language} className="rounded-xl bg-subtle px-3 py-1.5 text-sm font-medium text-copy-secondary">{language}</span>)}
              </div>
            </section>
          )}

          {campaign.mySubmissions && campaign.mySubmissions.length > 0 && (
            <section aria-labelledby="submissions-heading" className="space-y-3">
              <h2 id="submissions-heading" className="text-xl font-bold text-copy-primary">Your submissions</h2>
              <ul className="divide-y divide-border-subtle border-y border-surface-border">
                {campaign.mySubmissions.map((submission) => (
                  <li key={submission.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <a href={submission.postUrl} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-brand hover:underline">
                      <span className="truncate">{submission.postUrl}</span><ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                    </a>
                    <span className="shrink-0 text-sm font-semibold text-copy-secondary">{submission.status.replaceAll("_", " ")}</span>
                    {submission.rejectionReason && <p className="text-sm text-error">{submission.rejectionReason}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <section className="rounded-2xl border border-surface-border bg-surface p-5">
            <p className="text-xs font-bold text-copy-muted">PAYOUT EXAMPLE</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-brand">{formatEtb(examplePayout(campaign))}</p>
            <p className="mt-1 text-sm text-copy-secondary">Maximum at 10K views, before creator cap</p>
            <div className="my-5 border-t border-border-subtle" />
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-copy-muted">CPM</dt><dd className="font-mono font-semibold tabular-nums text-copy-primary">{campaign.cpmSantim ? `${formatEtb(campaign.cpmSantim)} / 1K` : "Not set"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-copy-muted">Flat fee</dt><dd className="font-mono font-semibold tabular-nums text-copy-primary">{formatEtb(campaign.flatFeeSantim)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-copy-muted">Budget left</dt><dd className="font-mono font-semibold tabular-nums text-copy-primary">{formatEtb(campaign.remainingBudgetSantim)}</dd></div>
            </dl>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-label="Remaining campaign budget" aria-valuemin={0} aria-valuemax={100} aria-valuenow={campaign.remainingBudgetPercent}>
              <div className={`h-full rounded-full ${urgent ? "bg-warning" : "bg-brand"}`} style={{ width: `${campaign.remainingBudgetPercent}%` }} />
            </div>
          </section>

          <section className="rounded-2xl border border-surface-border bg-surface p-5">
            <h2 className="text-lg font-bold text-copy-primary">Payout rules</h2>
            <dl className="mt-4 divide-y divide-border-subtle text-sm">
              <Rule label="Min. views" value={campaign.minViews.toLocaleString("en-ET")} />
              <Rule label="Cap per post" value={campaign.capPerPostSantim === null ? "No cap" : formatEtb(campaign.capPerPostSantim)} />
              <Rule label="Cap per creator" value={campaign.capPerCreatorSantim === null ? "No cap" : formatEtb(campaign.capPerCreatorSantim)} />
              <Rule label="Min. ET audience" value={`${campaign.minEtSharePct}%`} />
              <Rule label="Max submissions / day" value={campaign.maxSubsPerDay === null ? "No daily limit" : campaign.maxSubsPerDay.toLocaleString("en-ET")} />
            </dl>
          </section>

          {assetUrl && (
            <a href={assetUrl} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface px-4 text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              <Download className="size-4" aria-hidden="true" />
              Download asset pack
            </a>
          )}

          <div className="space-y-2">
            {isCreator ? (
              <ClipSubmissionDialog
                campaignId={campaign.id}
                accounts={creator?.socialAccounts ?? []}
                hasTelebirrPhone={Boolean(creator?.telebirrPhone)}
                canSubmit={campaign.remainingBudgetSantim > 0 && campaign.endsAt > new Date()}
              />
            ) : (
              <Link href="/sign-in" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                Sign in to submit <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}
            {!isCreator && <p className="text-center text-xs leading-5 text-copy-muted">Sign in with a creator account to submit a clip.</p>}
          </div>
        </aside>
      </div>

      <section className="flex items-start gap-3 border-t border-surface-border pt-5 text-sm text-copy-muted">
        <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
        <p>Minimum Ethiopia audience share: <strong className="font-semibold text-copy-primary">{campaign.minEtSharePct}%</strong>. Campaign language preferences target content only; KlipET stays in English.</p>
      </section>
    </div>
  );
}

function Rule({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <dt className="text-copy-muted">{label}</dt>
      <dd className="text-right font-semibold tabular-nums text-copy-primary">{value}</dd>
    </div>
  );
}