"use client";

import { useState } from "react";
import { Heart, MessageCircle, Share2 } from "lucide-react";
import type { HeroVideoCardData, SocialPlatform } from "./hero-data";

function PlatformGlyph({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true">
          <path d="M16.5 3c.4 2.2 1.8 3.7 3.8 4.1v3c-1.4-.1-2.7-.5-3.8-1.2v6.1a5.5 5.5 0 1 1-4.8-5.4v3a2.6 2.6 0 1 0 1.9 2.5V3h2.9Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true">
          <path d="M21.2 7.2a2.7 2.7 0 0 0-1.9-1.9C17.6 4.8 12 4.8 12 4.8s-5.6 0-7.3.5a2.7 2.7 0 0 0-1.9 1.9A28.4 28.4 0 0 0 2.3 12c0 1.6.2 3.2.5 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.3.5 7.3.5s5.6 0 7.3-.5a2.7 2.7 0 0 0 1.9-1.9c.3-1.6.5-3.2.5-4.8 0-1.6-.2-3.2-.5-4.8ZM10.1 15.1V8.9l5.2 3.1-5.2 3.1Z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true">
          <path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.3-.1-2.2 0-3.8 1.4-3.8 3.9v2.3H8v3h2.4V21h3.1Z" />
        </svg>
      );
  }
}

function KineticVideoScene({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "tiktok":
      return (
        <div className="kh-scene kh-scene-tiktok">
          <span className="kh-scene-beam kh-beam-a" />
          <span className="kh-scene-beam kh-beam-b" />
          <div className="kh-scene-disc">
            <span className="kh-scene-disc-ring" />
            <span className="kh-scene-disc-core" />
          </div>
          <div className="kh-scene-wave">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      );
    case "instagram":
      return (
        <div className="kh-scene kh-scene-instagram">
          <span className="kh-scene-bokeh kh-bokeh-1" />
          <span className="kh-scene-bokeh kh-bokeh-2" />
          <span className="kh-scene-bokeh kh-bokeh-3" />
          <div className="kh-scene-reel-frame">
            <span className="kh-scene-reel-pan" />
          </div>
        </div>
      );
    case "youtube":
      return (
        <div className="kh-scene kh-scene-youtube">
          <span className="kh-scene-grid" />
          <span className="kh-scene-reticle" />
          <span className="kh-scene-sweep-line" />
        </div>
      );
    case "facebook":
      return (
        <div className="kh-scene kh-scene-facebook">
          <span className="kh-scene-flare" />
          <div className="kh-scene-cinema-bar kh-cinema-top" />
          <div className="kh-scene-cinema-bar kh-cinema-bottom" />
          <span className="kh-scene-pan-shape" />
        </div>
      );
  }
}

interface FloatingVideoCardProps {
  card: HeroVideoCardData;
  variant?: "stage" | "mobile";
}

export function FloatingVideoCard({ card, variant = "stage" }: FloatingVideoCardProps) {
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const showVideo = Boolean(card.videoSrc) && !videoFailed;

  return (
    <article
      className={`kh-video-card kh-video-${card.size} ${variant === "stage" ? card.slotClass : "kh-video-mobile"}`}
      style={
        {
          "--kh-card-from": card.accentFrom,
          "--kh-card-to": card.accentTo,
        } as React.CSSProperties
      }
      aria-label={`${card.platformLabel} creator clip example: ${card.title} by ${card.handle}`}
    >
      {/* Video layer when a valid asset URL is supplied */}
      {showVideo && (
        <video
          className={`kh-video-media ${videoReady ? "is-ready" : ""}`}
          src={card.videoSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
        />
      )}

      {/* Animated live-playing video scene (default & fallback) */}
      <div className={`kh-video-poster ${videoReady && showVideo ? "is-hidden" : ""}`} aria-hidden="true">
        <KineticVideoScene platform={card.platform} />
        <span className="kh-poster-sweep" />
      </div>

      {/* Top platform & live-playing equalizer pill */}
      <div className="kh-video-top">
        <span className={`kh-platform-pill kh-platform-${card.platform}`}>
          <PlatformGlyph platform={card.platform} />
          <span>{card.platformLabel}</span>
        </span>
        <span className="kh-duration-pill">
          <span className="kh-live-eq" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {card.duration}
        </span>
      </div>

      {/* Right-side social player action rail */}
      <div className="kh-video-rail" aria-hidden="true">
        <span>
          <Heart className="size-3" />
        </span>
        <span>
          <MessageCircle className="size-3" />
        </span>
        <span>
          <Share2 className="size-3" />
        </span>
      </div>

      {/* Bottom creator, title & animated playback progress bar */}
      <div className="kh-video-bottom">
        <span className="kh-video-handle">{card.handle}</span>
        <strong className="kh-video-title">{card.title}</strong>
        <span className="kh-video-views">{card.viewsLabel}</span>
        <span className="kh-video-progress" aria-hidden="true">
          <span className="kh-video-progress-fill" />
        </span>
      </div>
    </article>
  );
}
