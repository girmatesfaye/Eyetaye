// Lightweight client component that persists incoming ?ref= referral codes into a cookie for signup attribution.
"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

export function ReferralCapture() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const ref = searchParams.get("ref")?.trim();
    if (!ref || ref.length > 100) return;
    document.cookie = `klipet_ref=${encodeURIComponent(ref)}; Path=/; Max-Age=${30 * 24 * 60 * 60}; SameSite=Lax`;
  }, [searchParams]);

  return null;
}

