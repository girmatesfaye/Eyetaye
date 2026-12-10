"use client";

import { useEffect, useState } from "react";

function formatRemaining(milliseconds: number) {
  if (milliseconds <= 0) return "Campaign ended";
  const totalMinutes = Math.floor(milliseconds / 60_000);
  const days = Math.floor(totalMinutes / 1_440);
  const hours = Math.floor((totalMinutes % 1_440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h remaining`;
  if (hours > 0) return `${hours}h ${minutes}m remaining`;
  return `${minutes}m remaining`;
}

export function CampaignCountdown({
  endsAt,
  className = "font-mono text-sm font-semibold tabular-nums text-copy-primary",
}: {
  endsAt: string;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <time dateTime={endsAt} aria-live="polite" className={className}>
      {now === null ? "Starting countdown" : formatRemaining(new Date(endsAt).getTime() - now)}
    </time>
  );
}