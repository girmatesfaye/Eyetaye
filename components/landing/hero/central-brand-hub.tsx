import { Video } from "lucide-react";

interface CentralBrandHubProps {
  compact?: boolean;
}

/**
 * Central KlipET brand element with subtle glowing layers and concentric decorative rings.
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

      {/* Core KlipET emblem */}
      <div className="kh-hub-core">
        <span className="kh-hub-logo-mark">
          <Video className={compact ? "size-5" : "size-7"} />
        </span>
        <span className="kh-hub-wordmark">KlipET</span>
        {!compact && <span className="kh-hub-tagline">Creator Engine</span>}
      </div>
    </div>
  );
}

