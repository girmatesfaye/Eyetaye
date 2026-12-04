import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Check,
  CirclePlay,
  Clapperboard,
  ChevronDown,
  Eye,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { LandingLeaderboard } from "@/components/landing/landing-leaderboard";
import { getPublicCreatorLeaderboard } from "@/lib/profile/leaderboard";
import "./landing-page.module.css";

const styles = Object.fromEntries(
  [
    "page", "header", "headerInner", "brand", "brandIcon", "headerNav", "navLink", "industryMenu", "industryTrigger", "industryChevron", "industryPanel", "industryOption", "headerActions",
    "headerCta", "signIn", "hero", "heroCopy", "heroHeadingVisual", "heroPromise", "rotatingWindow", "rotatingTrack", "kicker", "heroDescription", "heroActions", "primaryCta",
    "secondaryCta", "heroFootnote", "previewStage", "previewOrbit", "activityStream", "activityToast", "activityToastViews", "activityToastEarned", "activityToastApproved", "campaignPreview", "previewTopline",
    "liveMark", "previewMenu", "previewCampaign", "previewArtwork", "artworkFrame", "artworkStamp",
    "previewDetails", "previewTags", "previewPlatforms", "previewFooter", "previewLabel", "previewArrow",
    "floatNote", "floatNoteTop", "floatNoteBottom", "noteIcon", "noteIconAlt", "scrollCue", "platformStrip",
    "platformList", "ethiopiaMark", "howSection", "sectionIntro", "sectionKicker", "steps", "step", "stepTop",
    "stepNumber", "trustSection", "trustVisual", "trustCard", "trustCardHeader", "trustStatus", "trustRow",
    "trustCheck", "trustLine", "trustPending", "trustSeal", "trustCopy", "trustFacts", "finalCta", "finalCtaCopy",
    "finalCtaActions", "brandLink", "faqSection", "faqIntro", "faqList", "faqItem", "footer", "footerLinks",
    "footerCopyright", "campaignShowcase", "campaignShowcaseIntro", "dashboardLabel", "dashboardFrame", "dashboardTopbar",
    "dashboardBrand", "dashboardBrandIcon", "dashboardTopActions", "dashboardPeriod", "dashboardAction", "dashboardBody",
    "dashboardRail", "dashboardRailMark", "dashboardRailItem", "dashboardRailActive", "dashboardContent", "dashboardHeading", "dashboardHeadingMeta",
    "dashboardMetrics", "dashboardMetric", "dashboardMetricLabel", "dashboardMetricValue", "metricChange", "dashboardChart",
    "dashboardChartHeader", "dashboardLegend", "chartArea", "chartBars", "chartBar", "chartAxis", "dashboardBottom",
    "dashboardCampaigns", "dashboardPanelHeading", "campaignTable", "campaignTableHead", "campaignTableRow", "campaignName",
    "campaignMeta", "campaignStatus", "statusLive", "statusReview", "statusDraft", "campaignThumb", "thumbBlue", "thumbGold",
    "campaignViews", "campaignSpend", "dashboardSide", "budgetPanel", "budgetRing", "budgetDetails", "budgetProgress",
    "settlementPanel", "settlementIcon", "dashboardCaption",
  ].map((className) => [className, className]),
) as Record<string, string>;

const steps = [
  {
    number: "01",
    title: "Find your campaign",
    description: "Choose a live brief that fits your editing style, audience, and the platforms you use.",
    icon: Clapperboard,
  },
  {
    number: "02",
    title: "Post and submit",
    description: "Make your clip, publish it on a linked account, and send us the post URL for review.",
    icon: Video,
  },
  {
    number: "03",
    title: "Earn on verified views",
    description: "Approved posts are tracked against platform data. Earnings settle into your wallet when the campaign closes.",
    icon: Wallet,
  },
];

const questions = [
  {
    question: "Can I browse campaigns before creating an account?",
    answer: "Yes. Open Discover to see the public campaign feed. You will need an account to submit a clip or manage your earnings.",
  },
  {
    question: "Do I get paid as soon as I post?",
    answer: "No. A submitted post must be reviewed, then its verified views are settled when the campaign closes. Approved posts do not create an immediate wallet balance.",
  },
  {
    question: "How are views verified?",
    answer: "KlipET checks performance through supported social platform APIs. Screenshot-based view claims are not used for payouts.",
  },
  {
    question: "How do withdrawals work?",
    answer: "Available earnings can be requested for Telebirr withdrawal once your balance reaches 200 ETB.",
  },
];

function BrandMark() {
  return (
    <Link href="/" className={styles.brand} aria-label="KlipET home">
      <span className={styles.brandIcon}>
        <Video className="size-5" aria-hidden="true" />
      </span>
      <span>KlipET</span>
    </Link>
  );
}

function CampaignPreview() {
  return (
    <div className={styles.previewStage} aria-label="Illustrative campaign and earnings preview">
      <div className={styles.previewOrbit} aria-hidden="true" />
      <div className={styles.activityStream} aria-hidden="true">
        <div className={`${styles.activityToast} ${styles.activityToastViews}`}><Eye className="size-4" /><span><strong>+1,240 views</strong><small>Verified on TikTok</small></span></div>
        <div className={`${styles.activityToast} ${styles.activityToastEarned}`}><Banknote className="size-4" /><span><strong>+840 ETB</strong><small>Added to creator wallet</small></span></div>
        <div className={`${styles.activityToast} ${styles.activityToastApproved}`}><BadgeCheck className="size-4" /><span><strong>Clip approved</strong><small>Campaign: Afrobeats edit</small></span></div>
      </div>
      <article className={styles.campaignPreview}>
        <div className={styles.previewTopline}>
          <span className={styles.liveMark}><span /> Illustrative preview</span>
          <span className={styles.previewMenu} aria-hidden="true">•••</span>
        </div>
        <div className={styles.previewCampaign}>
          <div className={styles.previewArtwork}>
            <div className={styles.artworkFrame}>
              <CirclePlay className="size-8" aria-hidden="true" />
              <span>YOUR NEXT CLIP</span>
            </div>
            <div className={styles.artworkStamp}>ET<br />✳</div>
          </div>
          <div className={styles.previewDetails}>
            <div className={styles.previewTags}><span>CLIPPING</span><span>OPEN BRIEF</span></div>
            <h2>Make something worth watching.</h2>
            <p>Pick a brief. Shape it in your style.</p>
            <div className={styles.previewPlatforms} aria-label="Supported platforms">
              <span><Video className="size-4" aria-hidden="true" /> Short video</span>
              <span><Check className="size-4" aria-hidden="true" /> Verified views</span>
            </div>
          </div>
        </div>
        <div className={styles.previewFooter}>
          <div>
            <span className={styles.previewLabel}>Your work, your wallet</span>
            <strong><Banknote className="size-4" aria-hidden="true" /> ETB</strong>
          </div>
          <span className={styles.previewArrow}><ArrowRight className="size-5" aria-hidden="true" /></span>
        </div>
      </article>
      <div className={`${styles.floatNote} ${styles.floatNoteTop}`}>
        <span className={styles.noteIcon}><BadgeCheck className="size-4" aria-hidden="true" /></span>
        <span><strong>Views checked</strong><small>Platform data, not screenshots</small></span>
      </div>
      <div className={`${styles.floatNote} ${styles.floatNoteBottom}`}>
        <span className={styles.noteIconAlt}><Wallet className="size-4" aria-hidden="true" /></span>
        <span><strong>Earn in ETB</strong><small>Clear campaign terms</small></span>
      </div>
    </div>
  );
}

async function LiveLandingLeaderboard() {
  const creators = await getPublicCreatorLeaderboard(5);
  return <LandingLeaderboard creators={creators} />;
}

export function LandingPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <BrandMark />
          <nav className={styles.headerNav} aria-label="Main navigation">
            <Link href="/discover" className={styles.navLink}>Campaigns</Link>
            <Link href="#how-it-works" className={styles.navLink}>How it works</Link>
            <Link href="#leaderboard" className={styles.navLink}>Leaderboard</Link>
            <Link href="#brand-campaigns" className={styles.navLink}>For brands</Link>
            <details className={styles.industryMenu}>
              <summary className={`${styles.navLink} ${styles.industryTrigger}`}>
                Explore <ChevronDown className={styles.industryChevron} aria-hidden="true" />
              </summary>
              <div className={styles.industryPanel}>
                <Link href="/all" className={styles.industryOption}>All campaigns<span>Browse every open brief</span></Link>
                <Link href="/music" className={styles.industryOption}>Music<span>Promote tracks and sounds</span></Link>
                <Link href="/streaming" className={styles.industryOption}>Streaming<span>Turn moments into clips</span></Link>
                <Link href="/gaming" className={styles.industryOption}>Gaming<span>Find gaming campaigns</span></Link>
                <Link href="/movies" className={styles.industryOption}>Movies<span>Find film campaigns</span></Link>
                <Link href="/brands" className={styles.industryOption}>Brands<span>Launch a campaign</span></Link>
              </div>
            </details>
          </nav>
          <div className={styles.headerActions}>
            <Link href="/sign-in" className={styles.signIn}>Sign in</Link>
            <Link href="/sign-up" className={styles.headerCta}>Join KlipET <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}><Sparkles className="size-4" aria-hidden="true" /> Built for creators in Ethiopia</p>
          <h1>
            <span className={styles.heroHeadingVisual} aria-hidden="true">
              Make the clip.
              <span className={styles.heroPromise}>
                <span className={styles.rotatingWindow}>
                  <span className={styles.rotatingTrack}>
                    <span>Earn in ETB.</span>
                    <span>Verified views.</span>
                    <span>Find a brief.</span>
                    <span>Earn in ETB.</span>
                  </span>
                </span>
              </span>
            </span>
            <span className="sr-only">Make the clip. Earn on verified views.</span>
          </h1>
          <p className={styles.heroDescription}>Create short videos for campaigns you care about. Get paid in ETB for views verified by the platforms you post on.</p>
          <div className={styles.heroActions}>
            <Link href="/discover" className={styles.primaryCta}>Explore campaigns <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href="/sign-up" className={styles.secondaryCta}>Create your account</Link>
          </div>
          <p className={styles.heroFootnote}>See live briefs first. Sign up when you are ready to post.</p>
        </div>
        <CampaignPreview />
        <a className={styles.scrollCue} href="#how-it-works"><ArrowDown className="size-4" aria-hidden="true" /> See how it works</a>
      </section>

      <section className={styles.platformStrip} aria-label="Supported social platforms and payout">
        <p>Made for short-form creators</p>
        <div className={styles.platformList}>
          <span><Clapperboard className="size-4" aria-hidden="true" /> TikTok</span>
          <span><Video className="size-4" aria-hidden="true" /> Instagram Reels</span>
          <span><CirclePlay className="size-4" aria-hidden="true" /> YouTube Shorts</span>
          <span className={styles.ethiopiaMark}><span>ETB</span> Settled in birr</span>
        </div>
      </section>

      <section className={styles.howSection} id="how-it-works">
        <div className={styles.sectionIntro}>
          <p className={styles.sectionKicker}>A clear path from idea to earnings</p>
          <h2>Three steps.<br />Your own creative voice.</h2>
          <p>Choose the work that fits you, make it your own, and know how performance turns into earnings.</p>
        </div>
        <ol className={styles.steps}>
          {steps.map(({ number, title, description, icon: Icon }) => (
            <li key={number} className={styles.step}>
              <div className={styles.stepTop}><span className={styles.stepNumber}>{number}</span><Icon className="size-5" aria-hidden="true" /></div>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>

      <Suspense fallback={<LandingLeaderboard creators={[]} />}>
        <LiveLandingLeaderboard />
      </Suspense>

      <section className={styles.trustSection}>
        <div className={styles.trustVisual}>
          <div className={styles.trustCard}>
            <div className={styles.trustCardHeader}><ShieldCheck className="size-5" aria-hidden="true" /><span>How a post is checked</span><span className={styles.trustStatus}>Verified</span></div>
            <div className={styles.trustRow}><span className={styles.trustCheck}><Check className="size-4" aria-hidden="true" /></span><span><strong>Post submitted</strong><small>Your public post link is reviewed</small></span><span className={styles.trustLine} /></div>
            <div className={styles.trustRow}><span className={styles.trustCheck}><Check className="size-4" aria-hidden="true" /></span><span><strong>Views checked</strong><small>Performance comes from platform data</small></span><span className={styles.trustLine} /></div>
            <div className={styles.trustRow}><span className={styles.trustPending}><Wallet className="size-4" aria-hidden="true" /></span><span><strong>Campaign settles</strong><small>Approved earnings move to your wallet</small></span></div>
          </div>
          <div className={styles.trustSeal}><BadgeCheck className="size-5" aria-hidden="true" /><span>Clear terms<br />at every step</span></div>
        </div>
        <div className={styles.trustCopy}>
          <p className={styles.sectionKicker}>Clarity over guesswork</p>
          <h2>Your effort deserves a clear count.</h2>
          <p>Campaigns show their requirements and earning terms up front. KlipET verifies eligible views through supported platform data, then settles approved earnings when a campaign closes.</p>
          <div className={styles.trustFacts}>
            <div><strong>200 ETB</strong><span>minimum available balance for a Telebirr withdrawal request</span></div>
            <div><strong>No screenshots</strong><span>view claims are checked against supported platform APIs</span></div>
          </div>
        </div>
      </section>

      <section className={styles.campaignShowcase} id="brand-campaigns">
        <div className={styles.campaignShowcaseIntro}>
          <div>
            <p className={styles.sectionKicker}>For brands and campaign teams</p>
            <h2>Launch and track every campaign.</h2>
            <p>One workspace for ETB budgets, verified views, approved clips, and creator activity, with settlement details when a campaign closes.</p>
          </div>
          <Link href="/sign-up/brand" className={styles.brandLink}>Set up a brand workspace <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>

        <div className={styles.dashboardFrame} aria-label="Illustrative KlipET brand dashboard. All figures shown are sample data.">
          <div className={styles.dashboardTopbar}>
            <div className={styles.dashboardBrand}>
              <span className={styles.dashboardBrandIcon}><Video className="size-4" aria-hidden="true" /></span>
              <strong>KlipET <span>/</span> Campaigns</strong>
            </div>
            <div className={styles.dashboardTopActions}>
              <span className={styles.dashboardPeriod}>Sample overview <span>Last 30 days</span></span>
              <Link href="/sign-up/brand" className={styles.dashboardAction}><span>+</span> Brand workspace</Link>
            </div>
          </div>
          <div className={styles.dashboardBody}>
            <aside className={styles.dashboardRail} aria-hidden="true">
              <span className={styles.dashboardRailMark}><Video className="size-4" /></span>
              <span className={`${styles.dashboardRailItem} ${styles.dashboardRailActive}`}><TrendingUp className="size-4" /></span>
              <span className={styles.dashboardRailItem}><Clapperboard className="size-4" /></span>
              <span className={styles.dashboardRailItem}><Wallet className="size-4" /></span>
            </aside>
            <div className={styles.dashboardContent}>
              <div className={styles.dashboardHeading}>
                <div><p>BRAND OVERVIEW</p><h3>Campaign performance</h3></div>
                <span className={styles.dashboardHeadingMeta}><span /> Sample data</span>
              </div>
              <div className={styles.dashboardMetrics}>
                <div className={styles.dashboardMetric}>
                  <span className={styles.dashboardMetricLabel}><Eye className="size-3.5" aria-hidden="true" /> Verified views</span>
                  <strong className={styles.dashboardMetricValue}>1,284,302</strong>
                  <span className={styles.metricChange}><TrendingUp className="size-3" aria-hidden="true" /> Across approved clips</span>
                </div>
                <div className={styles.dashboardMetric}>
                  <span className={styles.dashboardMetricLabel}><Wallet className="size-3.5" aria-hidden="true" /> ETB spent</span>
                  <strong className={styles.dashboardMetricValue}>8,450 ETB</strong>
                  <span className={styles.metricChange}>From verified funding</span>
                </div>
                <div className={styles.dashboardMetric}>
                  <span className={styles.dashboardMetricLabel}><Users className="size-3.5" aria-hidden="true" /> Active creators</span>
                  <strong className={styles.dashboardMetricValue}>42</strong>
                  <span className={styles.metricChange}>With approved clips</span>
                </div>
              </div>
              <div className={styles.dashboardBottom}>
                <div className={styles.dashboardChart}>
                  <div className={styles.dashboardChartHeader}>
                    <div><strong>Views over time</strong><span>Verified campaign views</span></div>
                    <span className={styles.dashboardLegend}><i /> Views</span>
                  </div>
                  <div className={styles.chartArea}>
                    <div className={styles.chartAxis} aria-hidden="true"><span>1.5M</span><span>1.0M</span><span>500K</span><span>0</span></div>
                    <div className={styles.chartBars} aria-label="Illustrative weekly verified views trend">
                      {[32, 46, 39, 61, 54, 77, 68, 89, 72, 96, 82, 100].map((height, index) => (
                                <span key={index} className={styles.chartBar} style={{ "--bar-height": `${height}%` } as React.CSSProperties} />
                      ))}
                    </div>
                  </div>
                  <div className={styles.chartAxisBottom}><span>Week 1</span><span>Week 2</span><span>Week 3</span><span>Week 4</span></div>
                </div>
                <div className={styles.dashboardSide}>
                  <div className={styles.budgetPanel}>
                    <div className={styles.dashboardPanelHeading}><strong>Budget used</strong><span>Sample</span></div>
                    <div className={styles.budgetDetails}>
                      <div className={styles.budgetRing}><span>68%</span></div>
                      <p><strong>8,450 ETB</strong><span>of 12,500 ETB</span></p>
                    </div>
                    <div className={styles.budgetProgress}><span /></div>
                    <small>Spend is calculated from verified campaign activity.</small>
                  </div>
                  <div className={styles.settlementPanel}>
                    <span className={styles.settlementIcon}><Check className="size-4" aria-hidden="true" /></span>
                    <span><strong>Settlement stays clear</strong><small>Creator payouts and platform fee shown at campaign close.</small></span>
                  </div>
                </div>
              </div>
              <div className={styles.dashboardCampaigns}>
                <div className={styles.dashboardPanelHeading}><strong>Recent campaigns</strong><span>Illustrative</span></div>
                <div className={styles.campaignTable}>
                  <div className={`${styles.campaignTableRow} ${styles.campaignTableHead}`}><span>Campaign</span><span>Status</span><span>Verified views</span><span>Spend</span></div>
                  <div className={styles.campaignTableRow}><span className={styles.campaignName}><i className={styles.campaignThumb}>M</i><span><strong>Mesob Sessions</strong><small>Music · TikTok, YouTube</small></span></span><span className={`${styles.campaignStatus} ${styles.statusLive}`}>Live</span><span className={styles.campaignViews}>824,610</span><span className={styles.campaignSpend}>5,200 ETB</span></div>
                  <div className={styles.campaignTableRow}><span className={styles.campaignName}><i className={`${styles.campaignThumb} ${styles.thumbBlue}`}>A</i><span><strong>Addis After Dark</strong><small>Clipping · Instagram, TikTok</small></span></span><span className={`${styles.campaignStatus} ${styles.statusReview}`}>In review</span><span className={styles.campaignViews}>—</span><span className={styles.campaignSpend}>—</span></div>
                  <div className={styles.campaignTableRow}><span className={styles.campaignName}><i className={`${styles.campaignThumb} ${styles.thumbGold}`}>T</i><span><strong>Tell your story</strong><small>UGC · Instagram Reels</small></span></span><span className={`${styles.campaignStatus} ${styles.statusDraft}`}>Draft</span><span className={styles.campaignViews}>—</span><span className={styles.campaignSpend}>—</span></div>
                </div>
              </div>
              <p className={styles.dashboardCaption}>Illustrative interface and sample figures. Live campaign performance is based on verified platform data.</p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.finalCta}>
        <div className={styles.finalCtaCopy}>
          <p className={styles.sectionKicker}>Your next idea can start here</p>
          <h2>Find a brief that feels like you.</h2>
          <p>Browse open campaigns without an account. Join when you are ready to submit your first clip.</p>
        </div>
        <div className={styles.finalCtaActions}>
          <Link href="/discover" className={styles.primaryCta}>Browse campaigns <ArrowRight className="size-4" aria-hidden="true" /></Link>
          <Link href="/sign-up/brand" className={styles.brandLink}>I represent a brand</Link>
        </div>
      </section>

      <section className={styles.faqSection}>
        <div className={styles.faqIntro}>
          <p className={styles.sectionKicker}>Good to know</p>
          <h2>Before you post.</h2>
          <p>Understand the rules and payout timing before you get started.</p>
        </div>
        <div className={styles.faqList}>
          {questions.map(({ question, answer }) => (
            <details key={question} className={styles.faqItem}>
              <summary>{question}<span aria-hidden="true">+</span></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className={styles.footer}>
        <BrandMark />
        <p>Clip. Post. Earn Verified ETB.</p>
        <div className={styles.footerLinks}>
          <Link href="/discover">Browse campaigns</Link>
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up/brand">For brands</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
        <span className={styles.footerCopyright}>© KlipET</span>
      </footer>
    </main>
  );
}
