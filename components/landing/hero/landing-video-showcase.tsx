"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, MessageCircle, Pause, Play } from "lucide-react";

const baseClips = [
  {
    id: "courtside-1",
    src: "/video/video4.mp4",
    poster: "/video/posters/courtside.jpg",
    label: "Courtside energy",
    objectPosition: "75% center",
    views: "94.2K",
    comments: "1.1K",
    earnedEtb: "2,820 ETB",
  },
  {
    id: "stage-1",
    src: "/video/video1.mp4",
    poster: "/video/posters/stage.jpg",
    label: "On stage",
    objectPosition: "center",
    views: "218K",
    comments: "3.4K",
    earnedEtb: "6,540 ETB",
  },
  {
    id: "jersey-1",
    src: "/video/video3.mp4",
    poster: "/video/posters/jersey.jpg",
    label: "Game-day moment",
    objectPosition: "center",
    views: "162K",
    comments: "2.2K",
    earnedEtb: "4,860 ETB",
  },
  {
    id: "courtside-2",
    src: "/video/video4.mp4",
    poster: "/video/posters/courtside.jpg",
    label: "Courtside",
    objectPosition: "center",
    views: "312K",
    comments: "4.8K",
    earnedEtb: "9,360 ETB",
  },
  {
    id: "stage-2",
    src: "/video/video1.mp4",
    poster: "/video/posters/stage.jpg",
    label: "Music launch",
    objectPosition: "25% center",
    views: "145K",
    comments: "1.9K",
    earnedEtb: "4,350 ETB",
  },
  {
    id: "jersey-2",
    src: "/video/video3.mp4",
    poster: "/video/posters/jersey.jpg",
    label: "Creator drop",
    objectPosition: "80% center",
    views: "88.7K",
    comments: "980",
    earnedEtb: "2,660 ETB",
  },
] as const;

// Duplicate so the horizontal loop wraps seamlessly without any visible jump
const showcaseClips = [
  ...baseClips.map((clip) => ({ ...clip, key: `a-${clip.id}` })),
  ...baseClips.map((clip) => ({ ...clip, key: `b-${clip.id}` })),
];

type ClipItem = (typeof showcaseClips)[number];

function ReelCard({
  clip,
  onPlayingChange,
  registerRef,
}: {
  clip: ClipItem;
  onPlayingChange: (playing: boolean) => void;
  registerRef: (el: HTMLButtonElement | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  function handleToggle() {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      void video.play().catch(() => {
        // Ignore autoplay/play interruption errors
      });
      return;
    }

    video.pause();
  }

  return (
    <button
      ref={registerRef}
      type="button"
      onClick={handleToggle}
      className="ey-reel-card"
      aria-label={`${isPlaying ? "Pause" : "Play"} ${clip.label} clip — ${clip.views} views, ${clip.comments} comments, earned ${clip.earnedEtb}`}
      aria-pressed={isPlaying}
    >
      <video
        ref={videoRef}
        className="ey-reel-media"
        src={clip.src}
        poster={clip.poster}
        muted
        loop
        playsInline
        preload="none"
        style={{ objectPosition: clip.objectPosition }}
        onPlay={() => {
          setIsPlaying(true);
          onPlayingChange(true);
        }}
        onPause={() => {
          setIsPlaying(false);
          onPlayingChange(false);
        }}
        onEnded={() => {
          setIsPlaying(false);
          onPlayingChange(false);
        }}
      />

      {/* Top stat card overlay: views, comments & ETB earned */}
      <span className="ey-reel-stats" aria-hidden="true">
        <span className="ey-reel-stats-row">
          <span className="ey-reel-stat">
            <Eye className="size-3" />
            {clip.views}
          </span>
          <span className="ey-reel-stat">
            <MessageCircle className="size-3" />
            {clip.comments}
          </span>
        </span>
        <span className="ey-reel-earned">+{clip.earnedEtb}</span>
      </span>

      <span
        className={`ey-reel-control ${isPlaying ? "ey-reel-control-playing" : ""}`}
        aria-hidden="true"
      >
        {isPlaying ? (
          <Pause className="size-4" />
        ) : (
          <Play className="size-4 translate-x-[1px]" />
        )}
      </span>
    </button>
  );
}

export function LandingVideoShowcase() {
  const shellRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isHoveredRef = useRef(false);
  const activePlayingCountRef = useRef(0);

  useEffect(() => {
    const shell = shellRef.current;
    const track = trackRef.current;
    if (!shell || !track) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let lastTime = performance.now();
    let lastScrollY = window.scrollY;
    let offset = 0;
    let scrollVelocity = 0;
    const baseSpeedPxPerSec = 46;

    const onScroll = () => {
      const currentY = window.scrollY;
      const deltaY = currentY - lastScrollY;
      lastScrollY = currentY;
      // Add scroll momentum into the horizontal track (works both scrolling down & up)
      scrollVelocity += deltaY * 0.72;
      // Clamp extreme jump momentum
      scrollVelocity = Math.max(-180, Math.min(180, scrollVelocity));
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    const applyBendCurve = () => {
      const shellRect = shell.getBoundingClientRect();
      const centerX = shellRect.left + shellRect.width / 2;
      const halfWidth = Math.max(shellRect.width / 2, 1);

      for (let i = 0; i < cardRefs.current.length; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        const rect = card.getBoundingClientRect();
        const cardCenterX = rect.left + rect.width / 2;
        const rawNorm = (cardCenterX - centerX) / halfWidth;
        const clamped = Math.max(-1.45, Math.min(1.45, rawNorm));

        // Stronger 3D bend curve: center card rises forward, outer cards drop and wrap inward
        const arcY = clamped * clamped * 56;
        const tiltZ = clamped * 8.5;
        const rotateY = clamped * -28;
        const translateZ = -clamped * clamped * 52;
        const scale = 1.03 - Math.min(Math.abs(clamped), 1.3) * 0.08;

        card.style.transform = `translate3d(0, ${arcY.toFixed(2)}px, ${translateZ.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) rotateZ(${tiltZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const loopWidth = track.scrollWidth / 2;
      const autoActive =
        !prefersReduced &&
        !isHoveredRef.current &&
        activePlayingCountRef.current === 0;

      if (loopWidth > 0) {
        if (autoActive) {
          offset += baseSpeedPxPerSec * dt;
        }

        // Always blend in vertical-scroll momentum so scrolling up/down visibly scrolls the reel
        if (!prefersReduced && Math.abs(scrollVelocity) > 0.05) {
          offset += scrollVelocity;
          scrollVelocity *= Math.pow(0.08, dt);
        } else {
          scrollVelocity = 0;
        }

        // Seamless wrap in both forward and backward directions
        offset = ((offset % loopWidth) + loopWidth) % loopWidth;
        track.style.transform = `translate3d(-${offset.toFixed(2)}px, 0, 0)`;
      }

      applyBendCurve();
      rafId = window.requestAnimationFrame(tick);
    };

    applyBendCurve();
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  function handlePlayingChange(playing: boolean) {
    activePlayingCountRef.current = Math.max(
      0,
      activePlayingCountRef.current + (playing ? 1 : -1),
    );
  }

  return (
    <div
      ref={shellRef}
      className="ey-reel-strip-shell"
      aria-label="Creator short-form video showcase"
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
    >
      <div ref={trackRef} className="ey-reel-strip">
        {showcaseClips.map((clip, index) => (
          <ReelCard
            key={clip.key}
            clip={clip}
            onPlayingChange={handlePlayingChange}
            registerRef={(el) => {
              cardRefs.current[index] = el;
            }}
          />
        ))}
      </div>
    </div>
  );
}
