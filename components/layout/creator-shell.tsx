// Responsive creator workspace shell with desktop sidebar, mobile bottom nav, and secondary menu.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CircleHelp,
  ChevronLeft,
  Compass,
  Menu,
  PanelLeft,
  Scale,
  WalletCards,
  UserRound,
  Video,
} from "lucide-react";
import { Suspense, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { TelegramConnectBanner } from "@/components/layout/telegram-connect-banner";
import { EyetayeIcon } from "@/components/brand/eyetaye-logo";
import { cn } from "@/lib/utils";

const creatorLinks = [
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/clips", label: "My Clips", icon: Video },
  { href: "/wallet", label: "Wallet", icon: WalletCards },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/discover" className="flex min-w-0 items-center gap-3" aria-label="EYETAYE">
      <EyetayeIcon className="size-10" />
      <span className={cn("min-w-0 max-w-28 overflow-hidden whitespace-nowrap leading-tight transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", compact ? "max-w-0 opacity-0" : "max-w-28 opacity-100")}>
        <span className="block truncate font-[var(--font-heading)] text-lg font-bold text-copy-primary">EYETAYE</span>
      </span>
    </Link>
  );
}

function CreatorLinks({ mobile = false, collapsed = false, onNavigate }: { mobile?: boolean; collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return creatorLinks.map(({ href, label, icon: Icon }) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        title={collapsed ? label : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-semibold transition-[background-color,color,padding] duration-300",
          collapsed && "mx-auto w-11 justify-center px-0",
          active ? "bg-brand-dim text-brand" : "text-copy-secondary",
          "hover:bg-subtle hover:text-copy-primary",
          mobile && "min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-2 text-[11px]",
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className={cn("max-w-32 truncate overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", collapsed ? "max-w-0 opacity-0" : "max-w-32 opacity-100", mobile && "max-w-32 opacity-100")}>{label}</span>
      </Link>
    );
  });
}

function CreatorLinksFallback({ mobile = false }: { mobile?: boolean }) {
  return (
    <div aria-hidden="true" className={mobile ? "grid h-full grid-cols-4 gap-1" : "space-y-1"}>
      {creatorLinks.map(({ label }) => (
        <span key={label} className={mobile ? "mx-1 h-11 rounded-xl bg-subtle/60" : "block h-11 rounded-xl bg-subtle/60"} />
      ))}
    </div>
  );
}

function SecondaryMenu() {
  return (
    <div className="space-y-1 border-t border-surface-border pt-4">
      <SheetClose asChild>
        <Link href="/appeals" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle">
          <Scale className="size-5" aria-hidden="true" />
          Appeals
        </Link>
      </SheetClose>
      <SheetClose asChild>
        <Link href="/support" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle">
          <CircleHelp className="size-5" aria-hidden="true" />
          Support
        </Link>
      </SheetClose>
      <SignOutButton className="h-11 w-full justify-start px-3 text-copy-muted hover:text-copy-primary" />
    </div>
  );
}

export function CreatorShell({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  return (
    <div data-creator-shell className="min-h-screen bg-base text-copy-primary">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-surface-border bg-surface/95 px-4 backdrop-blur md:hidden">
        <BrandMark />
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <Sheet>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" size="icon" className="h-10 w-10 border-surface-border bg-surface" aria-label="Open menu" title="Open menu">
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="bg-surface text-copy-primary">
              <SheetHeader className="border-b border-surface-border px-5 py-5">
                <SheetTitle className="text-left">Navigation</SheetTitle>
              </SheetHeader>
              <div className="flex flex-1 flex-col justify-between px-4 pb-5">
                <div className="space-y-2 py-4">
                  <BrandMark />
                </div>
                <SecondaryMenu />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-surface-border bg-surface px-3 py-6 transition-[width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex", sidebarCollapsed ? "w-[4.5rem]" : "w-60")}>
        <div className={cn("mb-4 flex", sidebarCollapsed ? "justify-center" : "justify-end")}>
          <button type="button" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} className="grid size-9 place-items-center rounded-lg text-copy-muted transition-colors hover:bg-subtle hover:text-copy-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <span className="relative grid size-5 place-items-center" aria-hidden="true">
              <PanelLeft className="size-5" />
              <ChevronLeft className={cn("absolute right-0 size-3 bg-surface transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", sidebarCollapsed && "rotate-180")} />
            </span>
          </button>
        </div>
        <BrandMark compact={sidebarCollapsed} />
        <p className={cn("mb-3 mt-6 overflow-hidden whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-copy-muted transition-[opacity,height] duration-200", sidebarCollapsed ? "h-0 opacity-0" : "h-4 opacity-100 px-3")}>
          Creator workspace
        </p>
        <nav aria-label="Creator navigation" className="mt-6 space-y-1">
          <Suspense fallback={<CreatorLinksFallback />}>
            <CreatorLinks collapsed={sidebarCollapsed} />
          </Suspense>
        </nav>
        <div className="mt-auto space-y-4">
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
          <div className={cn("space-y-1 border-t border-surface-border pt-4", sidebarCollapsed && "flex flex-col items-center")}>
            <Link href="/appeals" title={sidebarCollapsed ? "Appeals" : undefined} className={cn("flex min-h-10 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle hover:text-copy-primary", sidebarCollapsed && "mx-auto w-11 justify-center px-0")}>
              <Scale className="size-4 shrink-0" aria-hidden="true" />
              <span className={sidebarCollapsed ? "sr-only" : undefined}>Appeals</span>
            </Link>
            <Link href="/support" title={sidebarCollapsed ? "Support" : undefined} className={cn("flex min-h-10 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle hover:text-copy-primary", sidebarCollapsed && "mx-auto w-11 justify-center px-0")}>
              <CircleHelp className="size-4 shrink-0" aria-hidden="true" />
              <span className={sidebarCollapsed ? "sr-only" : undefined}>Support</span>
            </Link>
            <SignOutButton iconOnly={sidebarCollapsed} className={cn("h-10 w-full justify-start px-3 text-copy-muted hover:text-copy-primary", sidebarCollapsed && "w-11 justify-center px-0")} />
          </div>
        </div>
      </aside>

      <main className={cn("mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 pb-24 pt-6 transition-[margin] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-6 md:min-h-screen md:px-10 md:pb-10 md:pt-10", sidebarCollapsed ? "md:ml-[4.5rem]" : "md:ml-60")}>
        <TelegramConnectBanner />
        {children}
      </main>

      <nav aria-label="Creator navigation" className="fixed inset-x-0 bottom-0 z-40 grid h-[4.5rem] grid-cols-4 border-t border-surface-border bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <Suspense fallback={<CreatorLinksFallback mobile />}>
          <CreatorLinks mobile />
        </Suspense>
      </nav>
    </div>
  );
}
