// Responsive creator workspace shell with desktop sidebar, mobile bottom nav, and secondary menu.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CircleHelp,
  Compass,
  Menu,
  Scale,
  WalletCards,
  UserRound,
  Video,
} from "lucide-react";
import { Suspense, type ReactNode } from "react";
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
import { cn } from "@/lib/utils";

const creatorLinks = [
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/clips", label: "My Clips", icon: Video },
  { href: "/wallet", label: "Wallet", icon: WalletCards },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

function BrandMark() {
  return (
    <Link href="/discover" className="flex min-w-0 items-center gap-3" aria-label="KlipET">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-on-brand">
        <Video className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-lg font-bold text-copy-primary">KlipET</span>
      </span>
    </Link>
  );
}

function CreatorLinks({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return creatorLinks.map(({ href, label, icon: Icon }) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
          active ? "bg-brand-dim text-brand" : "text-copy-secondary hover:bg-subtle hover:text-copy-primary",
          mobile && "min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-2 text-[11px]",
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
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

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-surface-border bg-surface px-4 py-6 md:flex">
        <BrandMark />
        <p className="mb-3 mt-10 px-3 text-[11px] font-bold uppercase tracking-wider text-copy-muted">
          Creator workspace
        </p>
        <nav aria-label="Creator navigation" className="space-y-1">
          <Suspense fallback={<CreatorLinksFallback />}>
            <CreatorLinks />
          </Suspense>
        </nav>
        <div className="mt-auto space-y-4">
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
          <div className="space-y-1 border-t border-surface-border pt-4">
            <Link href="/appeals" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle hover:text-copy-primary">
              <Scale className="size-4 shrink-0" aria-hidden="true" />
              Appeals
            </Link>
            <Link href="/support" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-copy-secondary hover:bg-subtle hover:text-copy-primary">
              <CircleHelp className="size-4 shrink-0" aria-hidden="true" />
              Support
            </Link>
            <SignOutButton className="h-10 w-full justify-start px-3 text-copy-muted hover:text-copy-primary" />
          </div>
        </div>
      </aside>

      <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 pb-24 pt-6 sm:px-6 md:ml-60 md:min-h-screen md:px-10 md:pb-10 md:pt-10">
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