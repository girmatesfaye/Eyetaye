"use client";

import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { EyetayeIcon } from "@/components/brand/eyetaye-logo";

const clips = [
  {
    id: "stage",
    src: "/video/video1.mp4",
    poster: "/video/posters/stage.jpg",
    label: "On stage",
  },
  {
    id: "jersey",
    src: "/video/video3.mp4",
    poster: "/video/posters/jersey.jpg",
    label: "A game-day moment",
  },
  {
    id: "courtside",
    src: "/video/video4.mp4",
    poster: "/video/posters/courtside.jpg",
    label: "Courtside",
  },
] as const;

export function LandingVideoShowcase() {
  const featuredVideo = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  function toggleFeaturedVideo() {
    const video = featuredVideo.current;
    if (!video) return;

    if (video.paused) {
      void video.play();
      return;
    }

    video.pause();
  }

  return (
    <section className="kh-video-showcase" aria-label="Creator video samples">
      <ol className="kh-video-list">
        {clips.map((clip, index) => (
          <li
            key={clip.id}
            className={`kh-video-item kh-video-item-${index + 1}`}
          >
            <article className="kh-video-card">
              <video
                ref={index === 1 ? featuredVideo : undefined}
                className="kh-video"
                src={clip.src}
                poster={clip.poster}
                controls
                playsInline
                preload="none"
                aria-label={`${clip.label} creator video`}
                onPlay={index === 1 ? () => setIsPlaying(true) : undefined}
                onPause={index === 1 ? () => setIsPlaying(false) : undefined}
                onEnded={index === 1 ? () => setIsPlaying(false) : undefined}
              >
                Your browser does not support embedded video.
              </video>
              {index === 1 && (
                <button
                  className="kh-video-brand-play"
                  type="button"
                  onClick={toggleFeaturedVideo}
                  aria-label={`${isPlaying ? "Pause" : "Play"} featured creator video`}
                  aria-pressed={isPlaying}
                >
                  <EyetayeIcon className="kh-video-brand-mark" />
                  {isPlaying ? (
                    <Pause className="kh-video-play-icon" aria-hidden="true" />
                  ) : (
                    <Play className="kh-video-play-icon" aria-hidden="true" />
                  )}
                </button>
              )}
              <p className="kh-video-label">{clip.label}</p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
