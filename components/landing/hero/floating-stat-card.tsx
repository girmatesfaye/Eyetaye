import { Award, CheckCircle2, Eye, Heart, Wallet } from "lucide-react";
import { AnimatedCounter } from "./animated-counter";
import type { HeroStatCardData } from "./hero-data";

function StatIcon({ kind }: { kind: HeroStatCardData["kind"] }) {
  switch (kind) {
    case "views":
      return <Eye className="size-4" aria-hidden="true" />;
    case "earnings":
      return <Wallet className="size-4" aria-hidden="true" />;
    case "likes":
      return <Heart className="size-4" aria-hidden="true" />;
    case "completed":
      return <CheckCircle2 className="size-4" aria-hidden="true" />;
    case "rewards":
      return <Award className="size-4" aria-hidden="true" />;
  }
}

interface FloatingStatCardProps {
  stat: HeroStatCardData;
  variant?: "stage" | "mobile";
}

export function FloatingStatCard({ stat, variant = "stage" }: FloatingStatCardProps) {
  const hasCounter = typeof stat.numericTarget === "number";

  return (
    <div
      className={`kh-stat-card kh-stat-kind-${stat.kind} ${variant === "stage" ? stat.slotClass : "kh-stat-mobile"}`}
      aria-label={
        hasCounter
          ? `${stat.prefix ?? ""}${stat.numericTarget}${stat.suffix ?? ""} ${stat.title}`
          : `${stat.title}: ${stat.subtitle}`
      }
    >
      <span className="kh-stat-icon">
        <StatIcon kind={stat.kind} />
      </span>
      <div className="kh-stat-body">
        <div className="kh-stat-headline">
          {hasCounter ? (
            <strong>
              <AnimatedCounter
                target={stat.numericTarget!}
                prefix={stat.prefix}
                suffix={stat.suffix}
              />{" "}
              <span className="kh-stat-label-inline">{stat.title}</span>
            </strong>
          ) : (
            <strong>{stat.title}</strong>
          )}
          {stat.badgeText ? <span className="kh-stat-badge">{stat.badgeText}</span> : null}
        </div>
        <small>{stat.subtitle}</small>
      </div>
    </div>
  );
}

