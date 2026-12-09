import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  ChevronDown,
  Clapperboard,
  Gamepad2,
  Music2,
  Video,
  Wallet,
} from "lucide-react";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { EyetayeIcon } from "@/components/brand/eyetaye-logo";
import { getPublicDiscoverData } from "@/lib/campaigns/public";
import type { CampaignListQuery } from "@/lib/campaigns/public";
import "./industry-landing-page.module.css";

const styles = Object.fromEntries(
  [
    "page", "header", "headerInner", "brand", "brandIcon", "headerNav", "navLink", "industryMenu", "industryTrigger", "industryChevron", "industryPanel", "industryOption", "headerActions", "signIn", "headerCta",
    "hero", "heroCopy", "eyebrow", "heroTitle", "heroDescription", "heroActions", "primaryCta", "secondaryCta", "heroNote", "heroVisual", "visualTopline", "liveIndicator", "visualLabel", "campaignImage", "imagePlaceholder", "visualContent", "visualCategory", "visualTitle", "visualBrand", "visualFooter", "verifiedMark", "heroStats", "heroStat", "campaignSection", "sectionHeading", "sectionTitle", "sectionCopy", "campaignGrid", "emptyState", "emptyIcon", "emptyTitle", "emptyCopy", "emptyLink", "workflow", "workflowIntro", "workflowTitle", "workflowList", "workflowItem", "workflowIcon", "workflowText", "brandBand", "brandCopy", "brandTitle", "brandDescription", "brandActions", "footer", "footerBrand", "footerLinks", "footerCopyright",
  ].map((className) => [className, className]),
) as Record<string, string>;

type IndustryKey = "music" | "streaming" | "gaming" | "movies" | "brands";
type CampaignFilters = Pick<CampaignListQuery, "type" | "platform" | "category">;

const industries: Record<IndustryKey, {
  label: string;
  headline: string;
  description: string;
  filters: CampaignFilters;
  icon: typeof Music2;
  proof: string[];
}> = {
  music: {
    label: "Music campaigns",
    headline: "Give the next great sound a bigger stage.",
    description: "Find open music briefs, create short-form edits in your own style, and earn ETB when your views are verified.",
    filters: { type: "MUSIC", platform: "ALL" },
    icon: Music2,
    proof: ["Sound-led briefs", "Creator-owned edits", "Verified views"],
  },
  streaming: {
    label: "Streaming campaigns",
    headline: "Make the moments from every stream travel further.",
    description: "Turn standout moments into clips for TikTok, Instagram Reels, or YouTube Shorts, with clear campaign terms from the start.",
    filters: { type: "CLIPPING", platform: "ALL" },
    icon: Video,
    proof: ["Stream highlights", "Short-form platforms", "Clear ETB terms"],
  },
  gaming: {
    label: "Gaming campaigns",
    headline: "Your best plays deserve more than one audience.",
    description: "Browse gaming briefs, shape the clips your community wants to watch, and track eligible views through supported platform data.",
    filters: { type: "ALL", platform: "ALL", category: "Gaming" },
    icon: Gamepad2,
    proof: ["Gameplay moments", "Made for your community", "Platform-verified views"],
  },
  movies: {
    label: "Film and movie campaigns",
    headline: "Bring the scenes people talk about to new viewers.",
    description: "Find film and entertainment briefs, make the story your own, and see how approved clips turn verified views into earnings.",
    filters: { type: "ALL", platform: "ALL", category: "Movies" },
    icon: Clapperboard,
    proof: ["Film-led briefs", "Creative freedom", "Transparent settlement"],
  },
  brands: {
    label: "For brands",
    headline: "Put your brief in the hands of local creators.",
    description: "Create an EYETAYE workspace to launch campaigns, review creator posts, and track approved views with clear ETB budgets and settlement terms.",
    filters: { type: "ALL", platform: "ALL" },
    icon: Building2,
    proof: ["Campaigns in one workspace", "Review submitted clips", "Verified activity and ETB"],
  },
};

const workflow = [
  { title: "Choose a brief", description: "Browse campaign requirements, platforms, and earning terms before you start.", icon: Clapperboard },
  { title: "Create and publish", description: "Make the clip in your own style and post it from a linked social account.", icon: Video },
  { title: "Submit and track", description: "Send the public post link for review. Eligible views are checked against platform data.", icon: BadgeCheck },
];

function BrandMark() {
  return (
    <Link href="/" className={styles.brand} aria-label="EYETAYE home">
      <EyetayeIcon className="size-9" />
      <span>EYETAYE</span>
    </Link>
  );
}

function IndustryHeader() {
  return (
    <header className={styles.header}>
      <nav className={styles.headerInner} aria-label="Main navigation">
        <BrandMark />
        <span className={styles.headerNav}>
          <Link href="/discover" className={styles.navLink}>Campaigns</Link>
          <details className={styles.industryMenu}>
            <summary className={`${styles.navLink} ${styles.industryTrigger}`}>
              Explore <ChevronDown className={styles.industryChevron} aria-hidden="true" />
            </summary>
            <span className={styles.industryPanel}>
              <Link href="/music" className={styles.industryOption}>Music</Link>
              <Link href="/streaming" className={styles.industryOption}>Streaming</Link>
              <Link href="/gaming" className={styles.industryOption}>Gaming</Link>
              <Link href="/movies" className={styles.industryOption}>Movies</Link>
              <Link href="/brands" className={styles.industryOption}>Brands</Link>
            </span>
          </details>
          <Link href="/#how-it-works" className={styles.navLink}>How it works</Link>
        </span>
        <span className={styles.headerActions}>
          <Link href="/sign-in" className={styles.signIn}>Sign in</Link>
          <Link href="/sign-up" className={styles.headerCta}>Join EYETAYE <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </span>
      </nav>
    </header>
  );
}

function CampaignVisual({
  industry,
  campaign,
}: {
  industry: (typeof industries)[IndustryKey];
  campaign: Awaited<ReturnType<typeof getPublicDiscoverData>>["campaigns"][number] | undefined;
}) {
  const Icon = industry.icon;
  const hasImage = campaign?.coverImageUrl?.startsWith("https://") ?? false;

  return (
    <aside className={styles.heroVisual} aria-label={campaign ? `Featured campaign: ${campaign.title}` : `${industry.label} preview`}>
      <span className={styles.visualTopline}>
        <span className={styles.liveIndicator}><span /> {campaign ? "Open campaign" : "EYETAYE campaigns"}</span>
        <span className={styles.visualLabel}>ETB</span>
      </span>
      {hasImage ? (
        <span className={styles.campaignImage}>
          <Image src={campaign!.coverImageUrl!} alt="" fill unoptimized loading="eager" sizes="(max-width: 700px) 90vw, 42vw" className="object-cover" />
        </span>
      ) : (
        <span className={styles.imagePlaceholder} aria-hidden="true"><Icon className="size-16" strokeWidth={1.2} /><span>EYETAYE / {industry.label}</span></span>
      )}
      <span className={styles.visualContent}>
        <span className={styles.visualCategory}>{campaign ? campaign.type.toLowerCase() : "Made for creators in Ethiopia"}</span>
        <strong className={styles.visualTitle}>{campaign?.title ?? industry.label}</strong>
        <span className={styles.visualBrand}>{campaign ? `By ${campaign.brand.name}` : "Browse briefs. Create your way."}</span>
      </span>
      <span className={styles.visualFooter}>
        <span><BadgeCheck className="size-4" aria-hidden="true" /> Verified campaign activity</span>
        <span className={styles.verifiedMark}><Check className="size-4" aria-hidden="true" /></span>
      </span>
    </aside>
  );
}

export async function IndustryLandingPage({ industryKey }: { industryKey: IndustryKey }) {
  const industry = industries[industryKey];
  const { campaigns, unavailable } = await getPublicDiscoverData(industry.filters);
  const Icon = industry.icon;
  const campaignHref = industryKey === "brands" ? "/sign-up/brand" : `/discover?${new URLSearchParams(
    Object.entries(industry.filters).filter(([key, value]) => key !== "platform" && value !== "ALL") as [string, string][],
  ).toString()}`;

  return (
    <main className={styles.page}>
      <IndustryHeader />

      <section className={styles.hero}>
        <article className={styles.heroCopy}>
          <p className={styles.eyebrow}><Icon className="size-4" aria-hidden="true" /> {industry.label}</p>
          <h1 className={styles.heroTitle}>{industry.headline}</h1>
          <p className={styles.heroDescription}>{industry.description}</p>
          <span className={styles.heroActions}>
            <Link href={campaignHref} className={styles.primaryCta}>{industryKey === "brands" ? "Create a brand workspace" : "Explore campaigns"}<ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href={industryKey === "brands" ? "/discover" : "/sign-up"} className={styles.secondaryCta}>{industryKey === "brands" ? "View creator campaigns" : "Join as a creator"}</Link>
          </span>
          <p className={styles.heroNote}>No account needed to browse open campaigns.</p>
        </article>
        <CampaignVisual industry={industry} campaign={campaigns[0]} />
      </section>

      <section className={styles.heroStats} aria-label="EYETAYE campaign principles">
        {industry.proof.map((item) => <span className={styles.heroStat} key={item}><Check className="size-4" aria-hidden="true" /> {item}</span>)}
      </section>

      <section className={styles.campaignSection} aria-labelledby="campaigns-heading">
        <header className={styles.sectionHeading}>
          <span>
            <p className={styles.eyebrow}>Open briefs</p>
            <h2 className={styles.sectionTitle} id="campaigns-heading">{industryKey === "brands" ? "Campaigns live on EYETAYE" : `Open ${industry.label.toLowerCase()}`}</h2>
          </span>
          <p className={styles.sectionCopy}>{campaigns.length} {campaigns.length === 1 ? "campaign" : "campaigns"} available</p>
        </header>
        {unavailable ? (
          <article className={styles.emptyState} role="status">
            <span className={styles.emptyIcon}><Wallet className="size-5" aria-hidden="true" /></span>
            <h3 className={styles.emptyTitle}>Campaigns are temporarily unavailable</h3>
            <p className={styles.emptyCopy}>We couldn’t reach the campaign service. Please try again in a moment.</p>
            <Link href={campaignHref} className={styles.emptyLink}>Continue to campaigns <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </article>
        ) : campaigns.length > 0 ? (
          <span className={styles.campaignGrid}>
            {campaigns.slice(0, 8).map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
          </span>
        ) : (
          <article className={styles.emptyState}>
            <span className={styles.emptyIcon}><Icon className="size-5" aria-hidden="true" /></span>
            <h3 className={styles.emptyTitle}>No open briefs in this category yet</h3>
            <p className={styles.emptyCopy}>Browse all campaigns to find another brief that fits your style.</p>
            <Link href="/discover" className={styles.emptyLink}>Browse all campaigns <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </article>
        )}
      </section>

      <section className={styles.workflow}>
        <article className={styles.workflowIntro}>
          <p className={styles.eyebrow}>From brief to payout</p>
          <h2 className={styles.workflowTitle}>Know what happens next.</h2>
          <p className={styles.sectionCopy}>Campaign requirements and earning terms are visible before you create. Approved activity is verified before settlement.</p>
        </article>
        <ul className={styles.workflowList}>
          {workflow.map(({ title, description, icon: StepIcon }) => (
            <li className={styles.workflowItem} key={title}>
              <span className={styles.workflowIcon}><StepIcon className="size-5" aria-hidden="true" /></span>
              <span className={styles.workflowText}><strong>{title}</strong><span>{description}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.brandBand}>
        <article className={styles.brandCopy}>
          <p className={styles.eyebrow}>{industryKey === "brands" ? "Start here" : "For campaign teams"}</p>
          <h2 className={styles.brandTitle}>{industryKey === "brands" ? "Build your next creator campaign." : "Have a brief for local creators?"}</h2>
          <p className={styles.brandDescription}>Set campaign terms, review submitted clips, and follow verified performance from one EYETAYE workspace.</p>
        </article>
        <span className={styles.brandActions}>
          <Link href="/sign-up/brand" className={styles.primaryCta}>Set up a brand workspace <ArrowRight className="size-4" aria-hidden="true" /></Link>
          <Link href="/brand" className={styles.secondaryCta}>Brand sign in</Link>
        </span>
      </section>

      <footer className={styles.footer}>
        <BrandMark />
        <span className={styles.footerLinks}><Link href="/discover">Campaigns</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></span>
        <span className={styles.footerCopyright}>Your Perspective. Your Influence.</span>
      </footer>
    </main>
  );
}