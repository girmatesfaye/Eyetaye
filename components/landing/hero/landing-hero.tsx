import Link from "next/link";
import { LandingVideoShowcase } from "./landing-video-showcase";
import "./landing-hero.css";

function HeadlineTicks() {
  return (
    <svg
      className="ey-hero-ticks"
      viewBox="0 0 28 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M22 6L10 2M20 15L4 14M21 24L9 28"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function RightArrowDoodle() {
  return (
    <svg
      className="ey-doodle-arrow-right"
      viewBox="0 0 72 64"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M52 6C60 22 48 44 16 52"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M23 44L14 52L25 56"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CtaArrowDoodle() {
  return (
    <svg
      className="ey-doodle-arrow-cta"
      viewBox="0 0 64 42"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 34C20 34 38 24 54 10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M44 10L55 9L52 20"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LandingHero() {
  return (
    <section className="ey-hero" aria-labelledby="Eyetaye-hero-heading">
      {/* Subtle warm curved background arcs matching the pin */}
      <div className="ey-hero-arcs" aria-hidden="true" />

      <div className="ey-hero-top">
        <p className="ey-hero-pill">
          Built for Ethiopia&apos;s short-form creators
        </p>

        <div className="ey-hero-title-wrap">
          <h1 id="Eyetaye-hero-heading" className="ey-hero-heading">
            <span className="ey-hero-line">Engage Audiences</span>
            <span className="ey-hero-line ey-hero-line-accent">
              <HeadlineTicks />
              with Viral Clips
            </span>
          </h1>

          <div className="ey-doodle-right" aria-hidden="true">
            <span className="ey-doodle-text">
              Elevate your
              <br />
              brand
            </span>
            <RightArrowDoodle />
          </div>
        </div>

        <p className="ey-hero-subtitle">
          Turn short-form clips into verified ETB earnings, or launch
          creator-powered campaigns that get your brand seen across TikTok,
          Reels, and Shorts.
        </p>
      </div>

      <LandingVideoShowcase />

      <div className="ey-hero-cta-area">
        <div className="ey-hero-cta-wrap">
          <div className="ey-doodle-cta" aria-hidden="true">
            <span className="ey-doodle-text">It&apos;s free</span>
            <CtaArrowDoodle />
          </div>

          <Link href="/sign-up" className="ey-hero-cta">
            Get Started
          </Link>
        </div>

        <Link href="/discover" className="ey-hero-sublink">
          Browse live campaigns
        </Link>
      </div>
    </section>
  );
}
