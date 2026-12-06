interface ConnectionPath {
  id: string;
  d: string;
  delay: string;
  duration: string;
  tabletVisible?: boolean;
}

const CONNECTION_PATHS: ConnectionPath[] = [
  // Left side: video cards -> center hub (500, 220)
  {
    id: "path-tiktok",
    d: "M 165 110 C 285 110, 355 190, 445 212",
    delay: "0s",
    duration: "3.6s",
    tabletVisible: true,
  },
  {
    id: "path-instagram",
    d: "M 270 295 C 345 295, 385 245, 445 228",
    delay: "0.9s",
    duration: "3.8s",
    tabletVisible: true,
  },
  {
    id: "path-youtube",
    d: "M 110 345 C 235 355, 345 270, 445 235",
    delay: "1.7s",
    duration: "4.2s",
    tabletVisible: false,
  },
  {
    id: "path-facebook",
    d: "M 325 85 C 385 95, 415 170, 452 200",
    delay: "2.3s",
    duration: "3.9s",
    tabletVisible: false,
  },
  // Right side: center hub -> earnings & campaign result cards
  {
    id: "path-views",
    d: "M 555 206 C 640 180, 710 92, 825 92",
    delay: "0.4s",
    duration: "3.5s",
    tabletVisible: true,
  },
  {
    id: "path-earned",
    d: "M 555 220 C 655 220, 705 182, 790 182",
    delay: "1.2s",
    duration: "3.7s",
    tabletVisible: true,
  },
  {
    id: "path-likes",
    d: "M 555 234 C 655 246, 720 278, 845 278",
    delay: "2.0s",
    duration: "4.0s",
    tabletVisible: true,
  },
  {
    id: "path-completed",
    d: "M 548 246 C 630 295, 685 358, 765 358",
    delay: "2.7s",
    duration: "4.1s",
    tabletVisible: false,
  },
];

/**
 * Lightweight SVG connecting paths with CSS-animated traveling light pulses.
 */
export function HeroConnectionLines() {
  return (
    <svg
      className="kh-connections"
      viewBox="0 0 1000 440"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kh-pulse-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--accent-soft)" stopOpacity="0.15" />
          <stop offset="50%" stopColor="var(--accent-primary)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--accent-soft)" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {CONNECTION_PATHS.map((path) => (
        <g
          key={path.id}
          className={path.tabletVisible ? "kh-conn-group" : "kh-conn-group kh-conn-desktop-only"}
        >
          {/* Base subtle guide path */}
          <path
            d={path.d}
            className="kh-conn-track"
            pathLength={100}
          />
          {/* Traveling light pulse */}
          <path
            d={path.d}
            className="kh-conn-pulse"
            pathLength={100}
            style={
              {
                "--kh-delay": path.delay,
                "--kh-dur": path.duration,
              } as React.CSSProperties
            }
          />
        </g>
      ))}
    </svg>
  );
}

