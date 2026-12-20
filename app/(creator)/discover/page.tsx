import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, CircleHelp, Filter, LayoutGrid, LogIn, Search } from "lucide-react";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { DiscoverFilterSelect } from "@/components/campaigns/discover-filter-select";
import { Loading } from "@/components/ui/loading";
import { getSession } from "@/lib/auth/server";
import {
  campaignListQuerySchema,
  getPublicDiscoverData,
  listPublicCampaigns,
} from "@/lib/campaigns/public";

const campaignTypes = [
  { value: "ALL", label: "All" },
  { value: "LOGO", label: "Logo" },
  { value: "MUSIC", label: "Music" },
  { value: "CLIPPING", label: "Clipping" },
  { value: "UGC", label: "UGC" },
] as const;

const platformFilters = [
  { value: "ALL", label: "All platforms" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "YOUTUBE", label: "YouTube" },
] as const;

const compensationFilters = [
  { value: "paid", label: "Paid" },
  { value: "free", label: "Community (Free)" },
  { value: "all", label: "All" },
] as const;

function PlatformMark({ platform }: { platform: (typeof platformFilters)[number]["value"] }) {
  if (platform === "ALL") return <LayoutGrid className="size-[18px]" aria-hidden="true" />;

  if (platform === "INSTAGRAM") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
        <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5.25" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="4.1" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="17.7" cy="6.6" r="1.15" fill="currentColor" />
      </svg>
    );
  }

  if (platform === "YOUTUBE") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="size-[19px]" aria-hidden="true">
        <path d="M21 7.2a2.7 2.7 0 0 0-1.9-1.9C17.4 4.8 12 4.8 12 4.8s-5.4 0-7.1.5A2.7 2.7 0 0 0 3 7.2 28 28 0 0 0 2.5 12c0 1.6.1 3.2.5 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.1.5 7.1.5s5.4 0 7.1-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.6.5-3.2.5-4.8s-.1-3.2-.5-4.8Z" stroke="currentColor" strokeWidth="1.7" />
        <path d="m10 15.4 5-3.4-5-3.4v6.8Z" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
      <path d="M15.2 3.2v11.2a4.1 4.1 0 1 1-3.2-4v3.2a1.2 1.2 0 1 0 .1.5V3.2h3.1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M15.2 5.2c.8 1.7 2.1 2.6 4 2.8v3.1c-1.6 0-2.9-.5-4-1.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function filterHref(
  type: string,
  platform: string,
  language?: string,
  category?: string,
  q?: string,
  compensation?: string,
) {
  const query = new URLSearchParams();
  if (type !== "ALL") query.set("type", type);
  if (platform !== "ALL") query.set("platform", platform);
  if (compensation && compensation !== "paid") query.set("compensation", compensation);
  if (language) query.set("language", language);
  if (category) query.set("category", category);
  if (q) query.set("q", q);
  return query.size ? `/discover?${query.toString()}` : "/discover";
}

export default function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; platform?: string; compensation?: string; language?: string; category?: string; q?: string }>;
}) {
  return (
    <Suspense fallback={<Loading variant="page" label="Loading campaigns…" />}>
      <DiscoverContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DiscoverContent({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; platform?: string; compensation?: string; language?: string; category?: string; q?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const parsed = campaignListQuerySchema.safeParse({ ...params, section: "all" });
  const filters = parsed.success ? parsed.data : campaignListQuerySchema.parse({ section: "all" });
  const [{ campaigns, facets, unavailable }, session] = await Promise.all([
    getPublicDiscoverData(filters),
    getSession(),
  ]);
  const featured = campaigns.filter((campaign) => campaign.isFeatured).slice(0, 3);
  const newest = campaigns.filter((campaign) => !campaign.isFeatured).slice(0, 6);

  const query = filters.q ?? "";

  return (
    <div data-marketplace className="space-y-6 pb-8">
      <header className="flex items-center justify-between gap-4 border-b border-surface-border pb-4">
        <h1 className="text-2xl font-bold leading-tight text-copy-primary">Discover</h1>
        <div className="flex items-center gap-2">
          <details className="group relative">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-surface-border px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
              <CircleHelp className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">How it works</span>
            </summary>
            <div className="fixed inset-x-4 z-30 mt-2 rounded-2xl border border-surface-border bg-elevated p-4 shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:z-20 sm:w-72">
              <p className="text-sm font-bold text-copy-primary">Post. Get verified. Earn.</p>
              <p className="mt-2 text-sm leading-6 text-copy-secondary">Choose a live campaign, publish on your linked social account, and submit your post for review. Views are verified through platform APIs.</p>
            </div>
          </details>
          {!session ? (
            <Link href="/sign-in" className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl bg-brand px-3.5 text-sm font-bold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              <LogIn className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          ) : null}
        </div>
      </header>

      <section aria-label="Campaign search and filters" className="space-y-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <nav aria-label="Campaign type" style={{ scrollbarWidth: "none" }} className="order-1 flex min-w-0 overflow-x-auto xl:shrink-0">
            {campaignTypes.map(({ value, label }) => {
              const active = filters.type === value;
              return (
                <Link
                  key={value}
                  href={filterHref(value, filters.platform, filters.language, filters.category, query, filters.compensation)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 shrink-0 items-center justify-center border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${active
                    ? "border-brand text-copy-primary"
                    : "border-transparent text-copy-muted hover:text-copy-primary"
                    }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="order-2 flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap xl:flex-1">
            <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:shrink-0">
              <nav aria-label="Search by platform" className="flex w-fit shrink-0 items-center gap-0.5 rounded-xl border border-surface-border bg-surface p-0.5 sm:gap-1 sm:p-1">
                {platformFilters.map(({ value, label }) => {
                  const active = filters.platform === value;
                  return (
                    <Link
                      key={value}
                      href={filterHref(filters.type, value, filters.language, filters.category, query, filters.compensation)}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                      title={label}
                      className={`grid size-8 place-items-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:size-9 ${active ? "bg-brand text-on-brand" : "text-copy-muted hover:bg-subtle hover:text-copy-primary"
                        }`}
                    >
                      <PlatformMark platform={value} />
                    </Link>
                  );
                })}
              </nav>
              <nav aria-label="Compensation filter" className="grid min-w-0 flex-1 grid-cols-3 items-center gap-0.5 rounded-xl border border-surface-border bg-surface p-0.5 sm:flex sm:w-fit sm:flex-none sm:gap-1 sm:p-1">
                {compensationFilters.map(({ value, label }) => {
                  const active = filters.compensation === value;
                  return (
                    <Link
                      key={value}
                      href={filterHref(filters.type, filters.platform, filters.language, filters.category, query, value)}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex h-8 min-w-0 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:h-9 sm:px-2.5 sm:text-xs ${active ? "bg-brand text-on-brand" : "text-copy-muted hover:bg-subtle hover:text-copy-primary"
                        }`}
                    >
                      {value === "free" ? (
                        <>
                          <span className="truncate sm:hidden">Free</span>
                          <span className="hidden sm:inline">{label}</span>
                        </>
                      ) : (
                        <span className="truncate">{label}</span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="flex w-full min-w-0 flex-1 items-center gap-2 sm:w-auto sm:min-w-[14rem]">
              <form action="/discover" method="get" className="flex min-w-0 flex-1 gap-2">
                {filters.type !== "ALL" && <input type="hidden" name="type" value={filters.type} />}
                {filters.platform !== "ALL" && <input type="hidden" name="platform" value={filters.platform} />}
                {filters.compensation !== "paid" && <input type="hidden" name="compensation" value={filters.compensation} />}
                {filters.language && <input type="hidden" name="language" value={filters.language} />}
                {filters.category && <input type="hidden" name="category" value={filters.category} />}
                <label className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-surface-border bg-surface px-4 focus-within:ring-2 focus-within:ring-brand">
                  <Search className="size-5 shrink-0 text-copy-muted" aria-hidden="true" />
                  <span className="sr-only">Search campaigns</span>
                  <input name="q" type="search" defaultValue={query} placeholder="Search for a campaign..." className="h-12 min-w-0 flex-1 bg-transparent text-sm text-copy-primary outline-none placeholder:text-copy-muted" />
                  <button type="submit" className="sr-only">Search</button>
                </label>
              </form>
              <details className="group relative shrink-0">
                <summary aria-label="Open campaign filters" className="grid size-12 cursor-pointer list-none place-items-center rounded-2xl border border-surface-border bg-surface text-copy-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                  <Filter className="size-5" aria-hidden="true" />
                </summary>
                <form action="/discover" method="get" className="absolute right-0 z-20 mt-2 grid w-[min(20rem,calc(100vw-2rem))] gap-3 rounded-2xl border border-surface-border bg-elevated p-4 shadow-lg">
                  {filters.type !== "ALL" && <input type="hidden" name="type" value={filters.type} />}
                  {filters.platform !== "ALL" && <input type="hidden" name="platform" value={filters.platform} />}
                  {filters.compensation !== "paid" && <input type="hidden" name="compensation" value={filters.compensation} />}
                  {query && <input type="hidden" name="q" value={query} />}
                  <label className="grid gap-1.5 text-xs font-semibold text-copy-secondary">
                    Content language
                    <DiscoverFilterSelect
                      name="language"
                      defaultValue={filters.language ?? ""}
                      allLabel="All languages"
                      options={facets.languages}
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-copy-secondary">
                    Category
                    <DiscoverFilterSelect
                      name="category"
                      defaultValue={filters.category ?? ""}
                      allLabel="All categories"
                      options={facets.categories}
                    />
                  </label>
                  <button type="submit" className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Apply filters</button>
                </form>
              </details>
            </div>
          </div>
        </div>
      </section>

      {unavailable ? (
        <section role="status" className="border-y border-warning/40 bg-warning/10 px-5 py-10 text-center">
          <h2 className="text-lg font-bold text-copy-primary">Campaigns are temporarily unavailable</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-copy-secondary">
            We couldn&apos;t reach the campaign service. Your filters are unchanged; try again in a moment.
          </p>
          <a href="/discover" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            Try again
          </a>
        </section>
      ) : campaigns.length === 0 ? (
        <section className="border-y border-surface-border py-12 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-subtle text-copy-secondary">
            <Search className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-copy-primary">No campaigns match these filters</h2>
          <p className="mt-2 text-sm text-copy-secondary">Try another content language or category.</p>
          <Link href={filterHref("ALL", "ALL")} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
            Show all campaigns <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <>
          {featured.length > 0 && (
            <CampaignSection title="Featured" campaigns={featured} id="featured" featured />
          )}
          {newest.length > 0 && <CampaignSection title="New" campaigns={newest} id="new" compactRow />}
          <CampaignSection title="All campaigns" campaigns={campaigns} id="all" />
        </>
      )}
    </div>
  );
}

function CampaignSection({
  title,
  campaigns,
  id,
  featured = false,
  compactRow = false,
}: {
  title: string;
  campaigns: Awaited<ReturnType<typeof listPublicCampaigns>>;
  id: string;
  featured?: boolean;
  compactRow?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <div className="flex items-end justify-between gap-4 border-b border-surface-border pb-3">
        <div>
          <h2 className="text-xl font-bold text-copy-primary">{title}</h2>
        </div>
        {id === "all" && <p className="shrink-0 text-sm text-copy-muted">{campaigns.length} total</p>}
      </div>
      {featured || compactRow ? (
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2" style={{ scrollbarWidth: "none" }}>
          {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} featured={featured} compact={compactRow} />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
        </div>
      )}
    </section>
  );
}