"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  ChevronLeft,
  FileStack,
  LayoutDashboard,
  PanelLeft,
  Scale,
  Settings,
  WalletCards,
  ArrowLeftRight,
  Banknote,
  Wallet,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { EyetayeIcon } from "@/components/brand/eyetaye-logo";
import { cn } from "@/lib/utils";

const adminLinks = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/campaigns", label: "Campaigns", icon: FileStack },
  { href: "/admin/moderation", label: "Moderation Queue", icon: ClipboardCheck },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: WalletCards },
  { href: "/admin/brand-refunds", label: "Brand Refunds", icon: Banknote },
  { href: "/admin/brand-wallet/top-ups", label: "Brand Funding", icon: Wallet },
  { href: "/admin/appeals", label: "Appeals", icon: Scale },
  { href: "/admin/reconciliation", label: "Reconciliation", icon: ArrowLeftRight },
  // Link to runtime system settings and feature toggles.
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  return (
    <div className="min-h-screen bg-base text-copy-primary">
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-surface-border bg-surface px-3 py-6 transition-[width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex", sidebarCollapsed ? "w-[4.5rem]" : "w-60")}>
        <div className={cn("mb-4 flex", sidebarCollapsed ? "justify-center" : "justify-end")}>
          <button type="button" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} className="grid size-9 place-items-center rounded-lg text-copy-muted transition-colors hover:bg-subtle hover:text-copy-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <span className="relative grid size-5 place-items-center" aria-hidden="true">
              <PanelLeft className="size-5" />
              <ChevronLeft className={cn("absolute right-0 size-3 bg-surface transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", sidebarCollapsed && "rotate-180")} />
            </span>
          </button>
        </div>
        <Link href="/admin" className={cn("flex items-center gap-3 overflow-hidden", sidebarCollapsed && "justify-center")} aria-label="Eyetaye admin workspace">
          <EyetayeIcon className="size-10" />
          <span className={cn("min-w-0 max-w-40 overflow-hidden whitespace-nowrap leading-tight transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", sidebarCollapsed ? "max-w-0 opacity-0" : "max-w-40 opacity-100")}>
            <span className="block truncate font-[var(--font-heading)] text-lg font-bold">Eyetaye</span>
            <span className="block text-xs text-copy-muted">Admin workspace</span>
          </span>
        </Link>
        <nav aria-label="Admin navigation" className="mt-6 space-y-1">
          {adminLinks.map(({ href, label, icon: Icon }) => {
            const isActive = href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                title={sidebarCollapsed ? label : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-semibold transition-[background-color,color,padding] duration-200",
                  sidebarCollapsed && "mx-auto w-11 justify-center px-0",
                  isActive ? "bg-brand-dim text-brand" : "text-copy-secondary",
                  "hover:bg-subtle hover:text-copy-primary",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className={cn("max-w-40 truncate whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", sidebarCollapsed ? "max-w-0 opacity-0" : "max-w-40 opacity-100")}>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className={cn("mt-auto space-y-3 border-t border-surface-border pt-4", sidebarCollapsed && "flex flex-col items-center")}>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
          <SignOutButton iconOnly={sidebarCollapsed} className={cn("h-11 w-full justify-start px-3 text-copy-muted hover:text-copy-primary", sidebarCollapsed && "w-11 justify-center px-0")} />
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

      <main className={cn("mx-auto min-h-screen max-w-6xl px-4 py-6 transition-[margin] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-6 md:px-10 md:py-10", sidebarCollapsed ? "md:ml-[4.5rem]" : "md:ml-60")}>
        {children}
      </main>
    </div>
  );
}
