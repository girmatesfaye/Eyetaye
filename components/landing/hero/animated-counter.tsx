"use client";

import { useEffect, useRef, useState } from "react";

interface AnimatedCounterProps {
  target: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
}

function formatCounterValue(value: number, target: number): string {
  const rounded = Math.round(value);
  if (target >= 1000) {
    return rounded.toLocaleString("en-US");
  }
  return String(rounded);
}

/**
 * Lightweight count-up animation using requestAnimationFrame and IntersectionObserver.
 * Respects `prefers-reduced-motion: reduce` by rendering the target value immediately.
 */
export function AnimatedCounter({
  target,
  prefix = "",
  suffix = "",
  durationMs = 1300,
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState<number>(target);
  const [hasAnimated, setHasAnimated] = useState(false);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (hasAnimated) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      return;
    }

    const node = ref.current;
    if (!node) return;

    let frameId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        if (!isVisible) return;

        observer.disconnect();
        setHasAnimated(true);

        const startTime = performance.now();
        const tick = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, elapsed / durationMs);
          // Smooth ease-out cubic
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplayValue(target * eased);

          if (progress < 1) {
            frameId = requestAnimationFrame(tick);
          } else {
            setDisplayValue(target);
          }
        };

        setDisplayValue(0);
        frameId = requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [durationMs, hasAnimated, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {formatCounterValue(displayValue, target)}
      {suffix}
    </span>
  );
}

