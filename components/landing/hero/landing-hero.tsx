import Link from "next/link";
import { ArrowDown, ArrowRight, Sparkles } from "lucide-react";
import { CentralBrandHub } from "./central-brand-hub";
import { FloatingStatCard } from "./floating-stat-card";
import { FloatingVideoCard } from "./floating-video-card";
import { HeroConnectionLines } from "./hero-connection-lines";
import { HERO_STAT_CARDS, HERO_VIDEO_CARDS } from "./hero-data";
import "./landing-hero.css";

export function LandingHero() {
  const mobileVideos = HERO_VIDEO_CARDS.filter((card) => card.showOnMobile);
  const mobileStats = HERO_STAT_CARDS.filter((stat) => stat.showOnMobile);

  return (
    <section className="kh-section" aria-labelledby="klipet-hero-heading">
      {/* Subtle ambient background wash */}
      <div className="kh-backdrop" aria-hidden="true" />

      <div className="kh-container">
        {/* Hero Headline & CTA Block */}
        <div className="kh-copy">
          <p className="kh-kicker">
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>Built for Ethiopia&apos;s creator economy</span>
          </p>

          <h1 id="klipet-hero-heading" className="kh-heading">
            Create. Promote. <span className="kh-heading-accent">Earn.</span>
          </h1>

          <p className="kh-description">
            Connect creators with brands, discover campaigns, create content, and earn rewards from
            your social media influence.
          </p>

          <div className="kh-actions">
            <Link href="/discover" className="kh-cta-primary">
              <span>Explore Campaigns</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/sign-up" className="kh-cta-secondary">
              Start Creating
            </Link>
          </div>

          <p className="kh-footnote">
            Browse live briefs freely. Illustrative creator &amp; campaign examples shown below.
          </p>
        </div>

        {/* Desktop & Tablet Animated Constellation Stage */}
        <div
          className="kh-stage"
          aria-label="Illustrative KlipET creator content and earnings constellation"
        >
          <HeroConnectionLines />

          {/* Left: Floating vertical creator video cards */}
          <div className="kh-left-cluster">
            {HERO_VIDEO_CARDS.map((card) => (
              <div
                key={card.id}
                className={card.showOnTablet ? "kh-slot-wrap" : "kh-slot-wrap kh-tablet-hide"}
              >
                <FloatingVideoCard card={card} variant="stage" />
              </div>
            ))}
          </div>

          {/* Center: KlipET brand hub */}
          <div className="kh-center-cluster">
            <CentralBrandHub />
          </div>

          {/* Right: Creator earnings & campaign results */}
          <div className="kh-right-cluster">
            {HERO_STAT_CARDS.map((stat) => (
              <div
                key={stat.id}
                className={stat.showOnTablet ? "kh-slot-wrap" : "kh-slot-wrap kh-tablet-hide"}
              >
                <FloatingStatCard stat={stat} variant="stage" />
              </div>
            ))}
          </div>
        </div>

        {/* Mobile-Specific Composition (clean, zero overflow, lightweight) */}
        <div
          className="kh-mobile-stage"
          aria-label="Illustrative KlipET creator clips and earnings summary"
        >
          <div className="kh-mobile-hub-row">
            <CentralBrandHub compact />
          </div>

          <div className="kh-mobile-videos">
            {mobileVideos.map((card) => (
              <FloatingVideoCard key={card.id} card={card} variant="mobile" />
            ))}
          </div>

          <div className="kh-mobile-stats">
            {mobileStats.map((stat) => (
              <FloatingStatCard key={stat.id} stat={stat} variant="mobile" />
            ))}
          </div>
        </div>

        <a className="kh-scroll-cue" href="#how-it-works">
          <ArrowDown className="size-4" aria-hidden="true" />
          <span>See how it works</span>
        </a>
      </div>
    </section>
  );
}

