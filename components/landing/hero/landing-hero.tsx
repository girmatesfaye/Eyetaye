import Link from "next/link";
import { ArrowDown, ArrowRight, Sparkles } from "lucide-react";
import { LandingVideoShowcase } from "./landing-video-showcase";
import "./landing-hero.css";

export function LandingHero() {
  return (
    <section className="kh-section" aria-labelledby="Eyetaye-hero-heading">
      <header className="kh-copy">
        <p className="kh-kicker">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Your Perspective. Your Influence.
        </p>

        <h1 id="Eyetaye-hero-heading" className="kh-heading">
          Create. Influence. <strong>Earn.</strong>
        </h1>

        <p className="kh-description">
          Eyetaye connects creators and businesses through content, influence, and
          creator-powered marketing campaigns.
        </p>

        <nav className="kh-actions" aria-label="Get started">
          <Link href="/discover" className="kh-cta-primary">
            Explore Campaigns
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link href="/sign-up" className="kh-cta-secondary">
            Start Creating
          </Link>
        </nav>

        <p className="kh-footnote">
          Browse live briefs freely. Illustrative creator &amp; campaign examples shown below.
        </p>
      </header>

      <LandingVideoShowcase />

      <a className="kh-scroll-cue" href="#how-it-works">
        <ArrowDown className="size-4" aria-hidden="true" />
        See how it works
      </a>
    </section>
  );
}
