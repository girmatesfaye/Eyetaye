import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CirclePlay,
  Clapperboard,
  Eye,
  ShieldCheck,
  SlidersHorizontal,
  Video,
  Wallet,
} from "lucide-react";
import { EyetayeIcon } from "@/components/brand/eyetaye-logo";
import { LandingHero } from "@/components/landing/hero/landing-hero";
import { LandingLeaderboard } from "@/components/landing/landing-leaderboard";
import {
  LiveCampaignsShowcase,
  type LandingCampaignCardItem,
} from "@/components/landing/live-campaigns-showcase";
import { EarningsCalculator } from "@/components/landing/earnings-calculator";
import { listPublicCampaigns } from "@/lib/campaigns/public";
import { getPublicCreatorLeaderboard } from "@/lib/profile/leaderboard";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import { formatEtb } from "@/lib/utils";

const questions = [
  {
    question: "Can I browse campaigns before creating an account?",
    answer:
      "Yes. Open Discover to explore the public campaign feed. You only need an account when you are ready to submit a clip or manage earnings.",
  },
  {
    question: "Do I get paid as soon as I post?",
    answer:
      "No. Every submitted clip is reviewed first, and verified views are settled into your ETB wallet when the campaign closes.",
  },
  {
    question: "How are views verified?",
    answer:
      "Eyetaye verifies performance through supported social platform APIs. Screenshot-based view claims are never used for payouts.",
  },
  {
    question: "How do brands fund campaigns?",
    answer:
      "Brands set an ETB budget, CPM or flat rate, platform rules, and review requirements—with clear settlement reporting when the campaign closes.",
  },
];

function BrandMark() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-copy-primary"
      aria-label="Eyetaye home"
    >
      <EyetayeIcon className="size-9" />
      <span>Eyetaye</span>
    </Link>
  );
}

async function LiveCampaignsSection() {
  const campaigns = await listPublicCampaigns({
    type: "ALL",
    platform: "ALL",
    compensation: "paid",
  }).catch(() => []);

  const items: LandingCampaignCardItem[] = campaigns.slice(0, 6).map((c) => {
    const rateLabel = c.cpmSantim
      ? `${formatEtb(c.cpmSantim)} / 1K`
      : c.flatFeeSantim
        ? `${formatEtb(c.flatFeeSantim)} flat`
        : "Rewarded";

    return {
      id: c.id,
      title: c.title,
      brandName: c.brand.name,
      type: c.type,
      coverImageUrl: c.coverImageUrl,
      platforms: c.platforms,
      rateLabel,
      budgetLabel: `${formatEtb(c.budgetSantim)} pool`,
      remainingPercent: c.remainingBudgetPercent,
      href: `/discover/${c.id}`,
    };
  });

  return <LiveCampaignsShowcase campaigns={items} />;
}

async function LiveLandingLeaderboard() {
  const creators = await getPublicCreatorLeaderboard(5);
  return <LandingLeaderboard creators={creators} />;
}

async function LivePlatformFeeBanner() {
  await connection();
  const feePercent = await getBrandServiceFeePercent().catch(() => 0);
  const isFree = feePercent === 0;

  return (
    <section
      aria-label="Current platform fee"
      className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] pt-4 pb-6"
    >
      <div
        className={
          isFree
            ? "flex flex-col items-center justify-between gap-4 rounded-3xl border border-[#06D6A0]/35 bg-[#06D6A0]/12 px-6 py-5 text-center sm:flex-row sm:text-left dark:border-[#06D6A0]/30 dark:bg-[#06D6A0]/10"
            : "flex flex-col items-center justify-between gap-4 rounded-3xl border border-surface-border bg-surface px-6 py-5 text-center shadow-sm sm:flex-row sm:text-left"
        }
      >
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3.5">
          <span
            className={
              isFree
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#06D6A0] px-3 py-1 text-xs font-extrabold tabular-nums text-[#0A0F14]"
                : "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0F3D3E] px-3 py-1 text-xs font-extrabold tabular-nums text-[#F6F1E9] dark:bg-[#EADCC8] dark:text-[#0F3D3E]"
            }
          >
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            {isFree ? "0% Platform Fee" : `${feePercent}% Platform Fee`}
          </span>
          <p className="text-sm font-medium text-[#0A0F14] dark:text-[#F6F1E9]">
            {isFree
              ? "Currently 0% platform fee—brands launch and settle campaigns with zero platform fees."
              : `Current platform fee is ${feePercent}%—clear, transparent settlement with no hidden charges.`}
          </p>
        </div>

        <Link
          href="/sign-up/brand"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0F3D3E] px-4 py-2 text-xs font-bold text-[#F6F1E9] transition-colors hover:bg-[#162629] dark:bg-[#F6F1E9] dark:text-[#0A0F14]"
        >
          Launch a campaign
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export function LandingPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-base text-copy-primary">
      {/* Flush Transparent Navbar matching RankUP style + Log in / Sign up */}
      <header className="relative z-20 mx-auto flex max-w-[82rem] items-center justify-between gap-4 px-[clamp(1rem,4vw,3.5rem)] pt-5 pb-2">
        <BrandMark />

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-7 md:flex"
        >
          <Link
            href="/discover"
            className="text-sm font-medium text-copy-secondary transition-colors hover:text-copy-primary"
          >
            Campaigns
          </Link>
          <Link
            href="#how-it-works"
            className="text-sm font-medium text-copy-secondary transition-colors hover:text-copy-primary"
          >
            Creators
          </Link>
          <Link
            href="#for-brands"
            className="text-sm font-medium text-copy-secondary transition-colors hover:text-copy-primary"
          >
            Brands
          </Link>
          <Link
            href="#leaderboard"
            className="text-sm font-medium text-copy-secondary transition-colors hover:text-copy-primary"
          >
            Leaderboard
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/sign-in"
            className="inline-flex h-10 items-center justify-center rounded-full border border-surface-border bg-surface px-4 text-sm font-semibold text-copy-primary transition-colors hover:border-copy-primary/40 hover:bg-subtle"
          >
            Log in
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex h-10 items-center justify-center rounded-full bg-brand px-5 text-sm font-bold text-white transition-all hover:bg-brand-hover"
          >
            Sign up
          </Link>
        </div>
      </header>

      {/* RankUP-inspired iPhone Centerpiece Hero */}
      <LandingHero />

      {/* Supported Platforms Pill Bar */}
      <section
        aria-label="Supported social platforms and currency"
        className="border-y border-border-subtle bg-surface/65 py-6"
      >
        <div className="mx-auto flex max-w-[82rem] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-[clamp(1rem,4vw,3.5rem)] text-xs font-semibold text-copy-secondary sm:justify-between">
          <span className="uppercase tracking-wider text-copy-muted">
            Built for short-form creators
          </span>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface px-3.5 py-1.5">
              <Clapperboard className="size-3.5 text-brand" aria-hidden="true" />
              TikTok
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface px-3.5 py-1.5">
              <Video className="size-3.5 text-brand" aria-hidden="true" />
              Instagram Reels
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface px-3.5 py-1.5">
              <CirclePlay className="size-3.5 text-brand" aria-hidden="true" />
              YouTube Shorts
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#06D6A0]/35 bg-[#06D6A0]/12 px-3.5 py-1.5 font-bold text-[#059669] dark:text-[#5EF2C8]">
              ETB Settled
            </span>
          </div>
        </div>
      </section>

      {/* Live Campaigns Showcase (real DB data + graceful sample fallback) */}
      <Suspense fallback={<LiveCampaignsShowcase campaigns={[]} />}>
        <LiveCampaignsSection />
      </Suspense>

      {/* Interactive ETB Earnings Calculator */}
      <EarningsCalculator />

      {/* Asymmetric Bento Grid: How Eyetaye Works & Trust */}
      <section
        id="how-it-works"
        aria-labelledby="bento-heading"
        className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] py-16 sm:py-22"
      >
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-3.5 py-1 text-xs font-semibold text-copy-secondary">
            <ShieldCheck className="size-3.5 text-[#059669] dark:text-[#06D6A0]" aria-hidden="true" />
            Built on real data, not guesswork
          </div>
          <h2
            id="bento-heading"
            className="mt-4 text-3xl font-extrabold tracking-tight text-copy-primary sm:text-4xl"
          >
            From post link to verified ETB.
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-12">
          {/* Large Bento Card 1 */}
          <div className="flex flex-col justify-between rounded-3xl border border-surface-border bg-surface p-6 shadow-sm sm:p-8 md:col-span-7">
            <div>
              <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-brand-dim text-brand">
                <Video className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-copy-primary">
                01 · Post on your linked account &amp; submit the URL
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-copy-secondary">
                Choose a campaign brief, edit in your own voice, publish to TikTok, Reels, or
                Shorts, and drop the public link for fast review.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Post submitted", "Brief checked", "Creator credited"].map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-copy-secondary"
                >
                  <Check className="size-3.5 text-[#059669] dark:text-[#06D6A0]" aria-hidden="true" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Bento Card 2 */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#233B3F] bg-[#0F3D3E] p-6 text-[#F6F1E9] shadow-sm sm:p-8 md:col-span-5">
            <div>
              <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-[#06D6A0]/18 text-[#5EF2C8]">
                <Eye className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-white">
                02 · API-verified views
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#EADCC8]/85">
                Every view count is verified through supported platform APIs—never inflated
                screenshots or manual claims.
              </p>
            </div>
            <div className="mt-6 inline-flex w-fit items-center gap-2 rounded-full border border-[#06D6A0]/40 bg-[#06D6A0]/15 px-3.5 py-1.5 text-xs font-bold text-[#5EF2C8]">
              <BadgeCheck className="size-4" aria-hidden="true" />
              No screenshots allowed
            </div>
          </div>

          {/* Bento Card 3 */}
          <div className="flex flex-col justify-between rounded-3xl border border-surface-border bg-subtle p-6 sm:p-8 md:col-span-5">
            <div>
              <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-surface text-copy-primary shadow-sm">
                <SlidersHorizontal className="size-5 text-brand" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-copy-primary">
                Clear terms up front
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-copy-secondary">
                See exact payout rates, caps per post, eligible platforms, and campaign rules
                before creating a single second of video.
              </p>
            </div>
          </div>

          {/* Large Bento Card 4 */}
          <div className="flex flex-col justify-between rounded-3xl border border-surface-border bg-surface p-6 shadow-sm sm:p-8 md:col-span-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-[#06D6A0]/15 text-[#059669] dark:text-[#06D6A0]">
                  <Wallet className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-bold text-copy-primary">
                  03 · Transparent ETB settlement
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-copy-secondary">
                  Approved clip earnings are calculated from verified views and recorded cleanly in
                  your Wallet ledger when the campaign closes.
                </p>
              </div>
              <div className="shrink-0 rounded-2xl border border-surface-border bg-base px-4 py-3 text-right">
                <p className="text-[11px] font-semibold text-copy-muted">Ledger currency</p>
                <p className="text-xl font-extrabold tabular-nums text-[#059669] dark:text-[#06D6A0]">
                  ETB
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Animated Dark Leaderboard */}
      <Suspense fallback={<LandingLeaderboard creators={[]} />}>
        <LiveLandingLeaderboard />
      </Suspense>

      {/* Dual Split Creator vs Brand CTA */}
      <section
        id="for-brands"
        aria-label="Get started as a creator or brand"
        className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] py-14 sm:py-20"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-[2rem] border border-brand/25 bg-brand p-8 text-white shadow-lg sm:p-10">
            <div>
              <span className="inline-flex rounded-full bg-white/18 px-3 py-1 text-xs font-semibold">
                For Creators
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Turn your clips into verified ETB.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/88 sm:text-base">
                Browse live campaigns freely, submit short-form clips from your linked accounts,
                and grow your public creator portfolio.
              </p>
            </div>
            <div className="mt-8">
              <Link
                href="/sign-up"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-[#0F3D3E] transition-transform hover:-translate-y-0.5"
              >
                Join as a creator
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[2rem] border border-[#233B3F] bg-[#0A0F14] p-8 text-[#F6F1E9] shadow-lg sm:p-10">
            <div>
              <span className="inline-flex rounded-full border border-[#EADCC8]/25 bg-white/10 px-3 py-1 text-xs font-semibold text-[#EADCC8]">
                For Brands
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Launch creator-powered campaigns.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#EADCC8]/82 sm:text-base">
                Fund campaigns in ETB, review every submitted clip before it counts, and pay only
                for platform-verified views with clear reports.
              </p>
            </div>
            <div className="mt-8">
              <Link
                href="/sign-up/brand"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#06D6A0] px-6 text-sm font-bold text-[#0A0F14] transition-transform hover:-translate-y-0.5"
              >
                Set up a brand workspace
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Compact FAQ */}
      <section className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand">Good to know</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-copy-primary">
              Before you post.
            </h2>
            <p className="mt-2 text-sm text-copy-secondary">
              Quick answers about campaigns, view verification, and payout timing.
            </p>
          </div>
          <div className="divide-y divide-[#E8DFD1] rounded-3xl border border-[#D8CEBD] bg-white px-6 shadow-sm dark:divide-[#233B3F] dark:border-[#233B3F] dark:bg-[#101B1D]">
            {questions.map(({ question, answer }) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#0A0F14] sm:text-base dark:text-[#F6F1E9] [&::-webkit-details-marker]:hidden">
                  <span className="text-[#0A0F14] dark:text-[#F6F1E9]">{question}</span>
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-[#EDE4D5] text-[#0A0F14] transition-transform group-open:rotate-45 dark:bg-[#162629] dark:text-[#F6F1E9]"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 pr-8 text-sm leading-relaxed text-[#334244] dark:text-[#D4E0DE]">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Live Platform Fee Notice (synced with admin system settings) */}
      <Suspense fallback={null}>
        <LivePlatformFeeBanner />
      </Suspense>

      {/* Footer */}
      <footer className="mt-8 border-t border-surface-border bg-surface/60">
        <div className="mx-auto flex max-w-[82rem] flex-col items-center justify-between gap-5 px-[clamp(1rem,4vw,3.5rem)] py-10 text-center sm:flex-row sm:text-left">
          <div>
            <BrandMark />
            <p className="mt-1.5 text-xs text-copy-muted">Your Perspective. Your Influence.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-sm font-medium text-copy-secondary">
            <Link href="/discover" className="hover:text-copy-primary">
              Campaigns
            </Link>
            <Link href="/sign-in" className="hover:text-copy-primary">
              Log in
            </Link>
            <Link href="/sign-up/brand" className="hover:text-copy-primary">
              For Brands
            </Link>
            <Link href="/privacy" className="hover:text-copy-primary">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-copy-primary">
              Terms
            </Link>
          </div>
          <span className="text-xs text-copy-muted">© 2026 Eyetaye · እይታዬ</span>
        </div>
      </footer>
    </main>
  );
}
