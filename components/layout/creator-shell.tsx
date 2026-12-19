// Responsive creator workspace shell with desktop sidebar, mobile bottom nav, and secondary menu.
"use client";

import { usePathname } from "next/navigation";
import {
  CircleHelp,
  Compass,
  Scale,
  WalletCards,
  UserRound,
  Video,
} from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { SheetClose } from "@/components/ui/sheet";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { TelegramConnectBanner } from "@/components/layout/telegram-connect-banner";
import {
  WorkspaceBottomNavLink,
  WorkspaceMain,
  WorkspaceMobileHeader,
  WorkspaceSidebar,
  WorkspaceSidebarLink,
  useSidebarCollapsed,
} from "@/components/layout/workspace-sidebar";
import { cn } from "@/lib/utils";

const creatorPrimaryLinks = [
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/clips", label: "My Clips", icon: Video },
  { href: "/wallet", label: "Wallet", icon: WalletCards },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

const creatorSecondaryLinks = [
  { href: "/appeals", label: "Appeals", icon: Scale },
  { href: "/support", label: "Support", icon: CircleHelp },
] as const;

const creatorSidebarLinks = [...creatorPrimaryLinks, ...creatorSecondaryLinks] as const;

function CreatorLinks({
  mobile = false,
  collapsed = false,
}: {
  mobile?: boolean;
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  if (mobile) {
    return creatorPrimaryLinks.map(({ href, label, icon }) => {
      const active = pathname === href || pathname.startsWith(`${href}/`);
      return (
        <WorkspaceBottomNavLink
          key={href}
          href={href}
          label={label}
          icon={icon}
          active={active}
        />
      );
    });
  }

  return creatorSidebarLinks.map(({ href, label, icon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <WorkspaceSidebarLink
        key={href}
        href={href}
        label={label}
        icon={icon}
        active={active}
        collapsed={collapsed}
      />
    );
  });
}

function CreatorLinksFallback({ mobile = false }: { mobile?: boolean }) {
  const items = mobile ? creatorPrimaryLinks : creatorSidebarLinks;
  return (
    <div aria-hidden="true" className={mobile ? "grid h-full grid-cols-4 gap-1" : "space-y-1"}>
      {items.map(({ label }) => (
        <span
          key={label}
          className={mobile ? "mx-1 h-11 rounded-xl bg-subtle/60" : "block h-11 rounded-xl bg-subtle/60"}
        />
      ))}
    </div>
  );
}

function CreatorSecondaryLinks({
  mobile = false,
  collapsed = false,
}: {
  mobile?: boolean;
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  if (mobile) {
    return creatorSecondaryLinks.map(({ href, label, icon }) => (
      <SheetClose key={href} asChild>
        <WorkspaceSidebarLink
          href={href}
          label={label}
          icon={icon}
          active={pathname === href || pathname.startsWith(`${href}/`)}
        />
      </SheetClose>
    ));
  }

  return creatorSecondaryLinks.map(({ href, label, icon }) => (
    <WorkspaceSidebarLink
      key={href}
      href={href}
      label={label}
      icon={icon}
      active={pathname === href || pathname.startsWith(`${href}/`)}
      collapsed={collapsed}
    />
  ));
}

function CreatorSecondaryLinksFallback() {
  return (
    <div aria-hidden="true" className="space-y-1">
      {creatorSecondaryLinks.map(({ label }) => (
        <span key={label} className="block h-10 rounded-xl bg-subtle/60" />
      ))}
    </div>
  );
}

export function CreatorShell({ children }: { children: ReactNode }) {
  const { collapsed, toggle } = useSidebarCollapsed();

  return (
    <div data-creator-shell className="min-h-dvh bg-base text-copy-primary">
      <WorkspaceMobileHeader
        brandHref="/discover"
        brandTitle="Eyetaye"
        brandAriaLabel="Eyetaye"
        sheetTitle="Creator menu"
        menuAriaLabel="Open menu"
        sheetContent={
          <nav aria-label="Secondary navigation" className="space-y-1">
            <Suspense fallback={<CreatorSecondaryLinksFallback />}>
              <CreatorSecondaryLinks mobile />
            </Suspense>
          </nav>
        }
        sheetFooter={
          <SignOutButton className="h-11 w-full justify-start px-3 text-copy-muted hover:text-copy-primary" />
        }
      />

      <WorkspaceSidebar
        collapsed={collapsed}
        onToggle={toggle}
        brandHref="/discover"
        brandTitle="Eyetaye"
        brandSubtitle="Creator workspace"
        brandAriaLabel="Eyetaye"
        footer={
          <>
            <div className="flex items-center gap-2">
              <ThemeToggle />
            </div>
            <div
              className={cn(
                "border-t border-surface-border pt-3",
                collapsed && "flex flex-col items-center",
              )}
            >
              <SignOutButton
                iconOnly={collapsed}
                className={cn(
                  "h-10 w-full justify-start rounded-xl px-3 text-copy-muted transition-all duration-150 hover:bg-subtle hover:text-copy-primary active:scale-[0.98]",
                  collapsed && "mx-auto size-10 justify-center gap-0 px-0",
                )}
              />
            </div>
          </>
        }
      >
        <nav aria-label="Creator navigation" className="space-y-1">
          <Suspense fallback={<CreatorLinksFallback />}>
            <CreatorLinks collapsed={collapsed} />
          </Suspense>
        </nav>
      </WorkspaceSidebar>

      <WorkspaceMain collapsed={collapsed} className="pb-24 md:pb-10">
        <TelegramConnectBanner />
        {children}
      </WorkspaceMain>

      <nav
        aria-label="Creator navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-[4.5rem] grid-cols-4 gap-1 border-t border-surface-border bg-surface/95 px-2 py-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Suspense fallback={<CreatorLinksFallback mobile />}>
          <CreatorLinks mobile />
        </Suspense>
      </nav>
    </div>
  );
}
