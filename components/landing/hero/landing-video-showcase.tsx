"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";

const baseClips = [
  {
    id: "courtside-1",
    src: "/video/video4.mp4",
    poster: "/video/posters/courtside.jpg",
    handle: "@addis.hoops",
    label: "Courtside energy",
    caption: "Courtside highlight · Verified ETB views",
    views: "312K+",
    likes: "48.2K",
    comments: "4.8K",
    saves: "6.1K",
    earnedEtb: "+9,360",
    engagement: "45%",
    objectPosition: "center",
  },
  {
    id: "stage-1",
    src: "/video/video1.mp4",
    poster: "/video/posters/stage.jpg",
    handle: "@mesob.sound",
    label: "On stage launch",
    caption: "Live music launch · Verified ETB views",
    views: "218K+",
    likes: "34.7K",
    comments: "3.4K",
    saves: "4.9K",
    earnedEtb: "+6,540",
    engagement: "38%",
    objectPosition: "center",
  },
  {
    id: "jersey-1",
    src: "/video/video3.mp4",
    poster: "/video/posters/jersey.jpg",
    handle: "@zema.clips",
    label: "Game-day drop",
    caption: "Match-day drop · Verified ETB views",
    views: "162K+",
    likes: "26.1K",
    comments: "2.2K",
    saves: "3.7K",
    earnedEtb: "+4,860",
    engagement: "41%",
    objectPosition: "center",
  },
  {
    id: "stage-2",
    src: "/video/video1.mp4",
    poster: "/video/posters/stage.jpg",
    handle: "@night.addis",
    label: "Backstage cut",
    caption: "Backstage remix · Verified ETB views",
    views: "145K+",
    likes: "21.4K",
    comments: "1.9K",
    saves: "2.8K",
    earnedEtb: "+4,350",
    engagement: "36%",
    objectPosition: "28% center",
  },
  {
    id: "courtside-2",
    src: "/video/video4.mp4",
    poster: "/video/posters/courtside.jpg",
    handle: "@ethio.motion",
    label: "Buzzer beater",
    caption: "Game-winner clip · Verified ETB views",
    views: "284K+",
    likes: "41.8K",
    comments: "3.9K",
    saves: "5.2K",
    earnedEtb: "+8,520",
    engagement: "49%",
    objectPosition: "74% center",
  },
  {
    id: "jersey-2",
    src: "/video/video3.mp4",
    poster: "/video/posters/jersey.jpg",
    handle: "@kicks.et",
    label: "Creator drop",
    caption: "Streetwear teaser · Verified ETB views",
    views: "119K+",
    likes: "18.6K",
    comments: "1.4K",
    saves: "2.3K",
    earnedEtb: "+3,570",
    engagement: "34%",
    objectPosition: "78% center",
  },
] as const;

// 3 copies so cards glide infinitely left & right through the iPhone lens without ever exposing edges
const showcaseClips = [
  ...baseClips.map((clip, i) => ({ ...clip, key: `set0-${clip.id}`, baseIndex: i })),
  ...baseClips.map((clip, i) => ({ ...clip, key: `set1-${clip.id}`, baseIndex: i })),
  ...baseClips.map((clip, i) => ({ ...clip, key: `set2-${clip.id}`, baseIndex: i })),
];

export function LandingVideoShowcase() {
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const statRefs = useRef<Array<HTMLDivElement | null>>([]);

  const isHoveredRef = useRef(false);
  const isPlayingRef = useRef(true);
  const isMutedRef = useRef(true);
  const activeDomIndexRef = useRef<number>(baseClips.length); // starts centered on copy #1 item 0
  const targetShiftRef = useRef<number | null>(null);

  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);

  const activeClip = baseClips[activeClipIndex] ?? baseClips[0];

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let lastTime = performance.now();
    let lastScrollY = window.scrollY;
    let scrollVelocity = 0; // extra scroll impulse in px/s (frame-rate independent)
    const AUTO_SCROLL_SPEED = 110;
    let autoSpeedCurrent = prefersReduced ? 0 : AUTO_SCROLL_SPEED; // smoothly ramped auto-scroll speed (px/s)
    let currentOffset = 0;
    let initialized = false;
    let stageWidth = stage.clientWidth;
    let cardCenters: number[] = [];
    let step = 0;
    let setWidth = 0;

    const getOffsetForDomIndex = (domIdx: number) => {
      const center = cardCenters[domIdx];
      if (center === undefined) return 0;
      return center - stageWidth / 2;
    };

    const getNearestDomIndex = (offsetVal: number) => {
      let bestIdx: number = baseClips.length;
      let bestDist = Infinity;
      for (let i = 0; i < cardCenters.length; i++) {
        const d = Math.abs(getOffsetForDomIndex(i) - offsetVal);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const measureLayout = (recenter: boolean) => {
      stageWidth = stage.clientWidth;
      const centers: number[] = [];
      for (let i = 0; i < cardRefs.current.length; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        centers[i] = card.offsetLeft + card.offsetWidth / 2;
      }
      cardCenters = centers;

      const first = cardRefs.current[0];
      const second = cardRefs.current[1];
      step = first && second ? Math.max(1, second.offsetLeft - first.offsetLeft) : 0;
      setWidth = step * baseClips.length;

      if (recenter && setWidth > 0) {
        currentOffset = getOffsetForDomIndex(activeDomIndexRef.current);
        targetShiftRef.current = null;
        scrollVelocity = 0;
      }
    };

    const applyVisuals = (scrollProgress: number) => {
      track.style.transform = `translate3d(-${currentOffset.toFixed(2)}px, 0, 0)`;

      const halfWidth = Math.max(stageWidth / 2, 1);
      let closestIdx = activeDomIndexRef.current;
      let closestDist = Infinity;

      for (let i = 0; i < cardCenters.length; i++) {
        const card = cardRefs.current[i];
        const cardCenter = cardCenters[i];
        if (!card || cardCenter === undefined) continue;

        const deltaFromCenter = cardCenter - currentOffset - halfWidth;
        const distPx = Math.abs(deltaFromCenter);
        if (distPx < closestDist) {
          closestDist = distPx;
          closestIdx = i;
        }

        const rawNorm = deltaFromCenter / halfWidth;
        const clamped = Math.max(-1.4, Math.min(1.4, rawNorm));
        const absNorm = Math.abs(clamped);

        // Smooth continuous easing from dead-center (exact 1:1 fit) to flanking arc with no pop
        const t = Math.min(1, absNorm / 0.92);
        const smooth = t * t * (3 - 2 * t);
        const dir = clamped < 0 ? -1 : 1;

        const arcY = smooth * 38;
        const rotateY = dir * smooth * -22;
        const rotateZ = dir * smooth * 6;
        const translateZ = -smooth * 56;
        const scale = 1 - smooth * 0.14;
        const blurPx = absNorm > 0.52 ? Math.min(4.0, (absNorm - 0.52) * 7.0) : 0;
        const opacity = absNorm > 0.58 ? Math.max(0.58, 1 - (absNorm - 0.58) * 0.55) : 1;

        card.style.transform = `translate3d(0, ${arcY.toFixed(2)}px, ${translateZ.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) rotateZ(${rotateZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        card.style.filter = blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : "none";
        card.style.opacity = opacity.toFixed(2);
        card.dataset.centered = absNorm < 0.14 ? "true" : "false";
      }

      syncVideoPlayback(closestIdx);

      // Gentle counter-drift on the tilted floating KPI stat cards
      const drifts = [-16, 14, -12, 18];
      const baseRotations = [-5, 5, -4, 4];
      statRefs.current.forEach((el, idx) => {
        if (!el) return;
        const drift = scrollProgress * (drifts[idx] ?? 10);
        el.style.transform = `translate3d(0, ${drift.toFixed(1)}px, 60px) rotate(${baseRotations[idx] ?? 0}deg)`;
      });
    };

    const syncVideoPlayback = (newDomIdx: number) => {
      if (activeDomIndexRef.current === newDomIdx && initialized) return;
      const prevIdx = activeDomIndexRef.current;
      activeDomIndexRef.current = newDomIdx;

      const prevVideo = videoRefs.current[prevIdx];
      if (prevVideo) {
        prevVideo.pause();
      }

      const nextVideo = videoRefs.current[newDomIdx];
      if (nextVideo) {
        nextVideo.muted = isMutedRef.current;
        if (isPlayingRef.current && !prefersReduced) {
          void nextVideo.play().catch(() => {});
        }
      }

      const clipMeta = showcaseClips[newDomIdx];
      if (clipMeta) {
        setActiveClipIndex(clipMeta.baseIndex);
      }
    };

    const onScroll = () => {
      const y = window.scrollY;
      const deltaY = y - lastScrollY;
      lastScrollY = y;
      if (Math.abs(deltaY) < 0.1) return;

      // Subtle, frame-rate independent velocity impulse that blends smoothly back into the glide
      if (!isHoveredRef.current) {
        targetShiftRef.current = null;
      }
      scrollVelocity += deltaY * 5.0;
      scrollVelocity = Math.max(-600, Math.min(600, scrollVelocity));
    };

    const resizeObserver = new ResizeObserver(() => {
      measureLayout(true);
      const viewportH = window.innerHeight || 1;
      const rect = stage.getBoundingClientRect();
      const scrollProgress = Math.max(
        -1,
        Math.min(1, (viewportH * 0.5 - (rect.top + rect.height * 0.5)) / viewportH),
      );
      applyVisuals(scrollProgress);
    });
    resizeObserver.observe(stage);
    resizeObserver.observe(track);

    window.addEventListener("scroll", onScroll, { passive: true });

    // Initial synchronous measurement & exact center placement
    measureLayout(true);
    if (setWidth > 0) {
      initialized = true;
      const initialVideo = videoRefs.current[baseClips.length];
      if (initialVideo && !prefersReduced) {
        initialVideo.muted = true;
        void initialVideo.play().catch(() => setIsPlaying(false));
      }
      applyVisuals(0);
    }

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (setWidth > 0) {
        if (!initialized) {
          measureLayout(true);
          initialized = true;
          const initialVideo = videoRefs.current[baseClips.length];
          if (initialVideo && !prefersReduced) {
            initialVideo.muted = true;
            void initialVideo.play().catch(() => setIsPlaying(false));
          }
        }

        // 1. Active magnetic snap (hover lock or manual arrow/card click)
        if (targetShiftRef.current !== null) {
          autoSpeedCurrent = 0;
          scrollVelocity = 0;
          const diff = targetShiftRef.current - currentOffset;
          if (Math.abs(diff) < 0.35) {
            currentOffset = targetShiftRef.current;
            targetShiftRef.current = null;
          } else {
            currentOffset += diff * (1 - Math.exp(-10 * dt));
          }
        } else if (isHoveredRef.current) {
          // 2. While hovered, smoothly settle any residual scroll impulse & keep centered
          autoSpeedCurrent = 0;
          if (Math.abs(scrollVelocity) > 8) {
            currentOffset += scrollVelocity * dt;
            scrollVelocity *= Math.exp(-6.5 * dt);
          } else if (scrollVelocity !== 0) {
            scrollVelocity = 0;
            const nearestIdx = getNearestDomIndex(currentOffset);
            targetShiftRef.current = getOffsetForDomIndex(nearestIdx);
          }
        } else if (!prefersReduced && isPlayingRef.current) {
          // 3. Continuous smooth horizontal glide left + subtle damped scroll impulse
          autoSpeedCurrent += (AUTO_SCROLL_SPEED - autoSpeedCurrent) * (1 - Math.exp(-4.5 * dt));
          if (Math.abs(scrollVelocity) > 0.5) {
            scrollVelocity *= Math.exp(-5.5 * dt);
          } else {
            scrollVelocity = 0;
          }
          currentOffset += (autoSpeedCurrent + scrollVelocity) * dt;
        } else {
          // Paused manually or reduced motion: still allow gentle scroll impulse decay
          autoSpeedCurrent = 0;
          if (Math.abs(scrollVelocity) > 0.5) {
            currentOffset += scrollVelocity * dt;
            scrollVelocity *= Math.exp(-5.8 * dt);
          } else {
            scrollVelocity = 0;
          }
        }

        // Keep offset inside the middle copy seamlessly so edges never empty
        const minOffset = getOffsetForDomIndex(baseClips.length - 1);
        const maxOffset = minOffset + setWidth;
        if (currentOffset < minOffset) {
          currentOffset += setWidth;
          if (targetShiftRef.current !== null) targetShiftRef.current += setWidth;
        } else if (currentOffset >= maxOffset) {
          currentOffset -= setWidth;
          if (targetShiftRef.current !== null) targetShiftRef.current -= setWidth;
        }

        // Read stage position once BEFORE mutating any card transforms (no layout thrashing)
        const viewportH = window.innerHeight || 1;
        const stageRect = stage.getBoundingClientRect();
        const scrollProgress = Math.max(
          -1,
          Math.min(1, (viewportH * 0.5 - (stageRect.top + stageRect.height * 0.5)) / viewportH),
        );

        applyVisuals(scrollProgress);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleNudge = (evt: Event) => {
      const delta = (evt as CustomEvent<number>).detail;
      const nextDomIdx = Math.max(
        1,
        Math.min(showcaseClips.length - 2, activeDomIndexRef.current + delta),
      );
      scrollVelocity = 0;
      targetShiftRef.current = getOffsetForDomIndex(nextDomIdx);
    };

    const handleSnapCurrent = () => {
      scrollVelocity = 0;
      const nearestIdx = getNearestDomIndex(currentOffset);
      targetShiftRef.current = getOffsetForDomIndex(nearestIdx);
    };

    const handleResumeGlide = () => {
      targetShiftRef.current = null;
    };

    stage.addEventListener("ey-nudge-clip", handleNudge);
    stage.addEventListener("ey-snap-current", handleSnapCurrent);
    stage.addEventListener("ey-resume-glide", handleResumeGlide);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      stage.removeEventListener("ey-nudge-clip", handleNudge);
      stage.removeEventListener("ey-snap-current", handleSnapCurrent);
      stage.removeEventListener("ey-resume-glide", handleResumeGlide);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  function nudgeClip(delta: number) {
    stageRef.current?.dispatchEvent(new CustomEvent("ey-nudge-clip", { detail: delta }));
  }

  function handleCardClick(domIdx: number) {
    if (domIdx === activeDomIndexRef.current) {
      togglePlay();
      return;
    }
    const delta = domIdx - activeDomIndexRef.current;
    nudgeClip(delta);
  }

  function togglePlay() {
    const activeVideo = videoRefs.current[activeDomIndexRef.current];
    if (!activeVideo) return;

    if (activeVideo.paused) {
      isPlayingRef.current = true;
      setIsPlaying(true);
      void activeVideo.play().catch(() => {});
    } else {
      isPlayingRef.current = false;
      setIsPlaying(false);
      activeVideo.pause();
    }
  }

  function toggleMute() {
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);

    const activeVideo = videoRefs.current[activeDomIndexRef.current];
    if (activeVideo) {
      activeVideo.muted = nextMuted;
    }
  }

  return (
    <div
      ref={stageRef}
      className="ru-stage"
      aria-label="Interactive creator feed where clips glide through the center iPhone"
      onMouseEnter={() => {
        isHoveredRef.current = true;
        stageRef.current?.dispatchEvent(new CustomEvent("ey-snap-current"));
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
        stageRef.current?.dispatchEvent(new CustomEvent("ey-resume-glide"));
      }}
    >
      {/* Sliding horizontal strip of vertical 9:16 videos passing behind/through the iPhone lens */}
      <div className="ru-track-clipper">
        <div ref={trackRef} className="ru-track">
          {showcaseClips.map((clip, index) => (
            <button
              key={clip.key}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              type="button"
              onClick={() => handleCardClick(index)}
              className="ru-stream-card"
              aria-label={`Focus ${clip.label} clip — ${clip.views} views, ${clip.comments} comments, earned ${clip.earnedEtb} ETB`}
            >
              <video
                ref={(el) => {
                  videoRefs.current[index] = el;
                }}
                className="ru-stream-video"
                src={clip.src}
                poster={clip.poster}
                muted
                loop
                playsInline
                preload="none"
                style={{ objectPosition: clip.objectPosition }}
              />

              {/* Compact frosted stat pill on top of each card */}
              <span className="ru-clip-pill" aria-hidden="true">
                <span className="ru-clip-pill-metrics">
                  <span>
                    <Eye className="size-3" /> {clip.views}
                  </span>
                  <span>
                    <MessageCircle className="size-3" /> {clip.comments}
                  </span>
                </span>
                <span className="ru-clip-pill-etb">{clip.earnedEtb} ETB</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Fixed Center iPhone Lens Frame hovering over the active sliding clip */}
      <div className="ru-lens-wrap">
        <div className="ru-lens-frame">
          <div className="ru-phone-island" aria-hidden="true" />

          {/* Top & bottom gradient scrims for crisp legibility */}
          <div className="ru-lens-scrim-top" aria-hidden="true" />
          <div className="ru-lens-scrim-bottom" aria-hidden="true" />

          {/* Social feed tabs */}
          <div className="ru-phone-topbar" aria-hidden="true">
            <span className="ru-phone-tab">Following</span>
            <span className="ru-phone-tab ru-phone-tab-active">For You</span>
          </div>

          {/* Right-side social action rail — updates live with the centered clip! */}
          <div className="ru-phone-rail" aria-hidden="true">
            <span className="ru-phone-action">
              <Heart className="size-4 fill-white/90 text-white" />
              <small>{activeClip.likes}</small>
            </span>
            <span className="ru-phone-action">
              <MessageCircle className="size-4 text-white" />
              <small>{activeClip.comments}</small>
            </span>
            <span className="ru-phone-action">
              <Bookmark className="size-4 text-white" />
              <small>{activeClip.saves}</small>
            </span>
            <span className="ru-phone-action">
              <Share2 className="size-4 text-white" />
              <small>Share</small>
            </span>
          </div>

          {/* Bottom caption + live playback / prev / next controls */}
          <div className="ru-phone-bottom">
            <div className="ru-phone-meta">
              <strong>{activeClip.handle}</strong>
              <p>{activeClip.caption}</p>
            </div>
            <div className="ru-phone-controls">
              <button
                type="button"
                onClick={togglePlay}
                className="ru-phone-ctrl-btn"
                aria-label={isPlaying ? "Pause active clip" : "Play active clip"}
                aria-pressed={isPlaying}
              >
                {isPlaying ? (
                  <Pause className="size-3.5" aria-hidden="true" />
                ) : (
                  <Play className="size-3.5 translate-x-[0.5px]" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="ru-phone-ctrl-btn"
                aria-label={isMuted ? "Unmute active clip" : "Mute active clip"}
                aria-pressed={!isMuted}
              >
                {isMuted ? (
                  <VolumeX className="size-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="size-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Left / Right manual glide arrows */}
        <button
          type="button"
          onClick={() => nudgeClip(-1)}
          className="ru-nav-arrow ru-nav-arrow-left"
          aria-label="Previous clip"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => nudgeClip(1)}
          className="ru-nav-arrow ru-nav-arrow-right"
          aria-label="Next clip"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>

        {/* Tilted Floating KPI Stat Cards dynamically bound to the clip passing through the iPhone! */}
        <div
          ref={(el) => {
            statRefs.current[0] = el;
          }}
          className="ru-float-stat ru-float-stat-tl"
          aria-hidden="true"
        >
          <strong>{activeClip.views}</strong>
          <span>Verified Views</span>
        </div>

        <div
          ref={(el) => {
            statRefs.current[1] = el;
          }}
          className="ru-float-stat ru-float-stat-tr"
          aria-hidden="true"
        >
          <strong className="ru-float-stat-emerald">{activeClip.earnedEtb}</strong>
          <span>ETB Earned</span>
        </div>

        <div
          ref={(el) => {
            statRefs.current[2] = el;
          }}
          className="ru-float-stat ru-float-stat-bl"
          aria-hidden="true"
        >
          <strong>{activeClip.comments}</strong>
          <span>Comments</span>
        </div>

        <div
          ref={(el) => {
            statRefs.current[3] = el;
          }}
          className="ru-float-stat ru-float-stat-br"
          aria-hidden="true"
        >
          <strong className="ru-float-stat-accent">{activeClip.engagement}</strong>
          <span>Engagement</span>
        </div>
      </div>
    </div>
  );
}
