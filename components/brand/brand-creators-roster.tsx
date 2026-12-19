"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { SocialPlatform } from "@prisma/client";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  RotateCcw,
  Users,
} from "lucide-react";
import { Loading } from "@/components/ui/loading";
import type { BrandCreatorsResponse } from "@/lib/brand/creators-math";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function BrandCreatorsRoster({
  initialData,
}: {
  initialData: BrandCreatorsResponse;
}) {
  const [data, setData] = useState<BrandCreatorsResponse>(initialData);
  const [campaignId, setCampaignId] = useState<string>("");
  const [platform, setPlatform] = useState<"" | SocialPlatform>("");
  const [sort, setSort] = useState<"verifiedViews" | "latestActivity">("verifiedViews");
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const isInitialRender = useRef(true);

  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
      return;
    }

    const controller = new AbortController();
    async function loadRoster() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (campaignId) params.set("campaignId", campaignId);
        if (platform) params.set("platform", platform);
        params.set("sort", sort);
        params.set("page", String(page));

        const res = await fetch(`/api/brand/creators?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(payload?.error || "Failed to load creators.");
        }

        const nextData = (await res.json()) as BrandCreatorsResponse;
        setData(nextData);
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load creators.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadRoster();
    return () => controller.abort();
  }, [campaignId, platform, sort, page, reloadTick]);

  const hasFilters = Boolean(campaignId || platform || sort !== "verifiedViews");

  function resetFilters() {
    setCampaignId("");
    setPlatform("");
    setSort("verifiedViews");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <section
        aria-label="Creator roster summary"
        className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-surface-border bg-border-subtle sm:grid-cols-3"
      >
        <div className="bg-surface p-5">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            <span>Unique creators</span>
            <Users className="size-3.5 text-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {formatNumber(data.summary.uniqueCreators)}
          </p>
        </div>

        <div className="bg-surface p-5">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            <span>Total submissions</span>
            <Film className="size-3.5 text-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {formatNumber(data.summary.totalSubmissions)}
          </p>
        </div>

        <div className="bg-surface p-5">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            <span>Verified views</span>
            <Eye className="size-3.5 text-brand" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {formatNumber(data.summary.verifiedViews)}
          </p>
        </div>
      </section>

      <section
        aria-label="Filter and sort creators"
        className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface p-4 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <div className="w-full min-w-0 sm:min-w-48 sm:flex-1">
          <label
            htmlFor="creators-campaign-filter"
            className="mb-1.5 block text-xs font-semibold text-copy-secondary"
          >
            Campaign
          </label>
          <Select
            value={campaignId || "__all__"}
            onValueChange={(value) => {
              setCampaignId(value === "__all__" ? "" : value);
              setPage(1);
            }}
          >
            <SelectTrigger id="creators-campaign-filter">
              <SelectValue placeholder="All campaigns" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All campaigns</SelectItem>
              {data.campaigns.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-44">
          <label
            htmlFor="creators-platform-filter"
            className="mb-1.5 block text-xs font-semibold text-copy-secondary"
          >
            Platform
          </label>
          <Select
            value={platform || "__all__"}
            onValueChange={(value) => {
              setPlatform(value === "__all__" ? "" : (value as SocialPlatform));
              setPage(1);
            }}
          >
            <SelectTrigger id="creators-platform-filter">
              <SelectValue placeholder="All platforms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All platforms</SelectItem>
              <SelectItem value="TIKTOK">TikTok</SelectItem>
              <SelectItem value="INSTAGRAM">Instagram</SelectItem>
              <SelectItem value="YOUTUBE">YouTube</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-52">
          <label
            htmlFor="creators-sort-select"
            className="mb-1.5 block text-xs font-semibold text-copy-secondary"
          >
            Sort by
          </label>
          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value as "verifiedViews" | "latestActivity");
              setPage(1);
            }}
          >
            <SelectTrigger id="creators-sort-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="verifiedViews">Verified views (high to low)</SelectItem>
              <SelectItem value="latestActivity">Latest activity</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {hasFilters && (
          <Button
            type="button"
            variant="outline"
            onClick={resetFilters}
            className="h-10 rounded-xl"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset
          </Button>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Try again
          </Button>
        </div>
      )}

      {loading && (
        <Loading
          variant="section"
          label="Updating creator roster…"
          className="min-h-0 py-8"
        />
      )}

      {data.creators.length === 0 && !loading ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface p-10 text-center">
          <Users className="mx-auto size-10 text-copy-muted" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-copy-primary">
            {hasFilters ? "No creators match these filters" : "No creators yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-copy-secondary">
            {hasFilters
              ? "Try clearing your campaign or platform filters to view all participating creators."
              : "Creators will appear here after they submit clips to your brand's campaigns."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {hasFilters ? (
              <Button type="button" variant="outline" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : (
              <Button asChild>
                <Link href="/brand/campaigns">Go to campaigns</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-surface-border bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-surface-border bg-subtle/60 text-xs font-semibold uppercase tracking-wide text-copy-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Creator
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Platforms &amp; Handles
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Campaigns
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Submissions
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Approved
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Verified Views
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Last Activity
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {data.creators.map((creator) => (
                    <tr
                      key={creator.creatorId}
                      className="transition-colors hover:bg-subtle/40"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-copy-primary">
                          {creator.profileHref ? (
                            <Link
                              href={creator.profileHref}
                              className="inline-flex items-center gap-1 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            >
                              <span>{creator.displayName}</span>
                              <ArrowUpRight className="size-3.5 text-copy-muted" aria-hidden="true" />
                            </Link>
                          ) : (
                            creator.displayName
                          )}
                        </div>
                        {creator.username &&
                          creator.displayName !== `@${creator.username}` && (
                            <div className="mt-0.5 text-xs text-copy-muted">
                              @{creator.username}
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {creator.handles.length > 0
                            ? creator.handles.map((item) => (
                              <span
                                key={`${item.platform}:${item.handle}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-base px-2 py-0.5 text-xs text-copy-secondary"
                              >
                                <span className="font-semibold text-copy-primary">
                                  {PLATFORM_LABELS[item.platform]}
                                </span>
                                <span>{item.handle}</span>
                              </span>
                            ))
                            : creator.platforms.map((p) => (
                              <span
                                key={p}
                                className="inline-flex items-center rounded-lg border border-surface-border bg-base px-2 py-0.5 text-xs font-semibold text-copy-secondary"
                              >
                                {PLATFORM_LABELS[p]}
                              </span>
                            ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-copy-primary">
                        {formatNumber(creator.campaignCount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-copy-primary">
                        {formatNumber(creator.totalSubmissions)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-copy-primary">
                        {formatNumber(creator.approvedSubmissions)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-copy-primary">
                        {formatNumber(creator.verifiedViews)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-copy-secondary">
                        {formatDate(creator.latestSubmittedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {data.creators.map((creator) => (
              <article
                key={creator.creatorId}
                className="rounded-2xl border border-surface-border bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-copy-primary">
                      {creator.profileHref ? (
                        <Link
                          href={creator.profileHref}
                          className="inline-flex items-center gap-1 hover:text-brand"
                        >
                          <span>{creator.displayName}</span>
                          <ArrowUpRight className="size-3.5 text-copy-muted" aria-hidden="true" />
                        </Link>
                      ) : (
                        creator.displayName
                      )}
                    </h3>
                    {creator.username &&
                      creator.displayName !== `@${creator.username}` && (
                        <p className="text-xs text-copy-muted">@{creator.username}</p>
                      )}
                  </div>
                  <span className="text-xs text-copy-muted">
                    {formatDate(creator.latestSubmittedAt)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {creator.handles.map((item) => (
                    <span
                      key={`${item.platform}:${item.handle}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-base px-2 py-0.5 text-xs text-copy-secondary"
                    >
                      <span className="font-semibold text-copy-primary">
                        {PLATFORM_LABELS[item.platform]}
                      </span>
                      <span>{item.handle}</span>
                    </span>
                  ))}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-surface-border pt-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-copy-muted">Campaigns</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-copy-primary">
                      {formatNumber(creator.campaignCount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-copy-muted">Submissions</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-copy-primary">
                      {formatNumber(creator.totalSubmissions)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-copy-muted">Approved</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-copy-primary">
                      {formatNumber(creator.approvedSubmissions)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-copy-muted">Verified views</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-copy-primary">
                      {formatNumber(creator.verifiedViews)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          {data.pagination.totalPages > 1 && (
            <nav
              aria-label="Creator roster pagination"
              className={cn(
                "flex items-center justify-between rounded-2xl border border-surface-border bg-surface px-4 py-3 text-sm",
              )}
            >
              <span className="text-copy-secondary">
                Page <span className="font-semibold text-copy-primary">{data.pagination.page}</span> of{" "}
                <span className="font-semibold text-copy-primary">{data.pagination.totalPages}</span>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.pagination.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.pagination.page >= data.pagination.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

