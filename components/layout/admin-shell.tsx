"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  FileStack,
  LayoutDashboard,
  Scale,
  Settings,
  WalletCards,
  ArrowLeftRight,
} from "lucide-react";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { cn } from "@/lib/utils";

const adminLinks = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/campaigns", label: "Campaigns", icon: FileStack },
  { href: "/admin/moderation", label: "Moderation Queue", icon: ClipboardCheck },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: WalletCards },
  { href: "/admin/appeals", label: "Appeals", icon: Scale },
  { href: "/admin/reconciliation", label: "Reconciliation", icon: ArrowLeftRight },
  // Link to runtime system settings and feature toggles.
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-base text-copy-primary">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-surface-border bg-surface px-4 py-6 md:flex">
        <Link href="/admin" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand text-on-brand">
            <LayoutDashboard className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-lg font-bold">KlipET</span>
            <span className="block text-xs text-copy-muted">Admin workspace</span>
          </span>
        </Link>
        <nav aria-label="Admin navigation" className="mt-10 space-y-1">
          {adminLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
                  active ? "bg-brand-dim text-brand" : "text-copy-secondary hover:bg-subtle hover:text-copy-primary",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 border-t border-surface-border pt-4">
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
          <SignOutButton className="h-11 w-full justify-start px-3 text-copy-muted hover:text-copy-primary" />
        </div>
      </aside>

      <header className="border-b border-surface-border bg-surface px-4 py-3 md:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href="/admin" className="min-w-0 truncate text-lg font-bold">Admin workspace</Link>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <SignOutButton variant="outline" className="h-10 border-surface-border bg-surface px-3 text-xs" />
          </div>
        </div>
        <nav aria-label="Admin navigation" className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {adminLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-lg px-3 py-2 text-xs font-semibold",
                pathname === href ? "bg-brand-dim text-brand" : "bg-subtle text-copy-secondary",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto min-h-screen max-w-6xl px-4 py-6 sm:px-6 md:ml-60 md:px-10 md:py-10">
        {children}
      </main>
    </div>
  );
}