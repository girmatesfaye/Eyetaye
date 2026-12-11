import { EyetayeIcon } from "@/components/brand/eyetaye-logo";

interface CentralBrandHubProps {
  compact?: boolean;
}

/**
 * Central Eyetaye brand element with subtle glowing layers and concentric decorative rings.
 */
export function CentralBrandHub({ compact = false }: CentralBrandHubProps) {
  return (
    <div className={`kh-hub ${compact ? "kh-hub-compact" : ""}`} aria-hidden="true">
      {/* Ambient radial glow */}
      <span className="kh-hub-glow" />
      <span className="kh-hub-glow-inner" />

      {/* Concentric decorative rings */}
      <span className="kh-hub-ring kh-hub-ring-outer" />
      <span className="kh-hub-ring kh-hub-ring-mid" />
      <span className="kh-hub-ring kh-hub-ring-inner" />

      {/* Core Eyetaye emblem */}
      <div className="kh-hub-core">
        <span className="kh-hub-logo-mark">
          <EyetayeIcon className={compact ? "size-7" : "size-10"} />
        </span>
        <span className="kh-hub-wordmark">Eyetaye</span>
        {!compact && <span className="kh-hub-tagline" lang="am">እይታዬ</span>}
      </div>
    </div>
  );
}
