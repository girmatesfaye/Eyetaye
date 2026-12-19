import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LandingVideoShowcase } from "./landing-video-showcase";
import "./landing-hero.css";

export function LandingHero() {
  return (
    <section className="ru-hero" aria-labelledby="Eyetaye-hero-heading">
      <div className="ru-hero-glow" aria-hidden="true" />

      <div className="ru-hero-intro">
        <p className="ru-hero-eyebrow">
          <span className="ru-hero-dot" aria-hidden="true" />
          Ethiopia&apos;s Creator Clipping Marketplace
        </p>

        <h1 id="Eyetaye-hero-heading" className="ru-hero-heading">
          Engage Audiences
          <br />
          <span>with Viral Clips</span>
        </h1>

        <p className="ru-hero-subtitle">
          Post short-form clips for live brand campaigns and earn verified ETB
          on every view—or launch creator-powered campaigns across TikTok,
          Reels, and YouTube Shorts.
        </p>

        <div className="ru-hero-actions">
          <Link href="/sign-up" className="ru-hero-cta">
            Get Started
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link href="/discover" className="ru-hero-secondary">
            Browse live campaigns
          </Link>
        </div>
      </div>

      <LandingVideoShowcase />
    </section>
  );
}
