"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SignOutButtonProps {
  redirectTo?: string;
  variant?: "default" | "outline" | "ghost";
  className?: string;
  label?: string;
  iconOnly?: boolean;
}

export function SignOutButton({
  redirectTo = "/sign-in",
  variant = "ghost",
  className,
  label = "Log out",
  iconOnly = false,
}: SignOutButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace(redirectTo);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      onClick={handleSignOut}
      disabled={busy}
      className={cn("gap-2", className)}
      title={label}
    >
      <LogOut className="size-4 shrink-0" aria-hidden="true" />
      <span className={iconOnly ? "sr-only" : undefined}>{busy ? "Signing out…" : label}</span>
    </Button>
  );
}

