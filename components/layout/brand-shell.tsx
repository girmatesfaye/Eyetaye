"use client";

import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Megaphone, UserRound, Users, Wallet } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  SidebarTooltip,
  WorkspaceBottomNavLink,
  WorkspaceMain,
  WorkspaceMobileActionHeader,
  WorkspaceSidebar,
  WorkspaceSidebarLink,
  useSidebarCollapsed,
} from "@/components/layout/workspace-sidebar";
import { cn } from "@/lib/utils";

const brandLinks = [
  { href: "/brand", label: "Overview", icon: LayoutDashboard },
  { href: "/brand/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/brand/creators", label: "Creators", icon: Users },
  // Brand Credit wallet link.
  { href: "/brand/wallet", label: "Wallet", icon: Wallet },
  { href: "/brand/account", label: "Account", icon: UserRound },
] as const;

function BrandLinks({
  mobile = false,
  collapsed = false,
}: {
  mobile?: boolean;
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  if (mobile) {
    return brandLinks.map(({ href, label, icon }) => {
      const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href);
      return (
        <WorkspaceBottomNavLink
          key={href}
          href={href}
          label={label}
          icon={icon}
          active={isActive}
        />
      );
    });
  }

  return brandLinks.map(({ href, label, icon }) => {
    const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href);
    return (
      <WorkspaceSidebarLink
        key={href}
        href={href}
        label={label}
        icon={icon}
        active={isActive}
        collapsed={collapsed}
      />
    );
  });
}

function BrandLinksFallback({ mobile = false }: { mobile?: boolean }) {
  return (
    <div aria-hidden="true" className={mobile ? "contents" : "space-y-1"}>
      {brandLinks.map(({ label }) => (
        <span
          key={label}
          className={mobile ? "mx-1 h-11 rounded-xl bg-subtle/60" : "block h-11 rounded-xl bg-subtle/60"}
        />
      ))}
    </div>
  );
}

export function BrandShell({
  children,
  brandName,
  brandLogoUrl,
}: {
  children: ReactNode;
  brandName: string;
  brandLogoUrl?: string | null;
}) {
  const router = useRouter();
  const { collapsed, toggle } = useSidebarCollapsed();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="min-h-dvh overflow-x-clip bg-base text-copy-primary">
      <WorkspaceMobileActionHeader
        brandHref="/brand"
        brandTitle={brandName}
        brandAriaLabel={`${brandName} workspace`}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={logout}
            className="h-10 gap-1.5 border-surface-border bg-surface px-3 text-xs transition-transform duration-150 active:scale-95"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Log out
          </Button>
        }
      />

      <WorkspaceSidebar
        collapsed={collapsed}
        onToggle={toggle}
        brandHref="/brand"
        brandTitle={brandName}
        brandSubtitle="Brand account"
        brandLogo={
          brandLogoUrl ? (
            <img
              src={brandLogoUrl}
              alt={`${brandName} logo`}
              className="size-10 shrink-0 rounded-xl border border-surface-border bg-white object-contain p-1 transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none"
            />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-sm font-bold text-brand transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none">
              {brandName.trim().charAt(0).toUpperCase() || "E"}
            </span>
          )
        }
        brandAriaLabel={`${brandName} workspace`}
        footer={
          <button
            type="button"
            onClick={logout}
            aria-label={collapsed ? "Log out" : undefined}
            className="group relative flex h-11 w-full items-center gap-3 rounded-xl pl-3.5 pr-3 text-sm font-semibold text-copy-muted transition-colors duration-200 ease-out hover:bg-subtle hover:text-copy-primary active:scale-[0.98] motion-reduce:transition-none"
          >
            <LogOut
              className="size-5 shrink-0 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none"
              aria-hidden="true"
            />
            <span
              aria-hidden={collapsed}
              className={cn(
                "overflow-hidden truncate whitespace-nowrap transition-[max-width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                collapsed
                  ? "pointer-events-none max-w-0 -translate-x-1 opacity-0"
                  : "max-w-36 translate-x-0 opacity-100 group-hover:translate-x-0.5",
              )}
            >
              Log out
            </span>
            <SidebarTooltip label="Log out" visible={collapsed} />
          </button>
        }
      >
        <nav aria-label="Brand navigation" className="space-y-1">
          <Suspense fallback={<BrandLinksFallback />}>
            <BrandLinks collapsed={collapsed} />
          </Suspense>
        </nav>
      </WorkspaceSidebar>

      <WorkspaceMain collapsed={collapsed} className="pb-24 md:pb-10">
        {children}
      </WorkspaceMain>

      <nav
        aria-label="Brand navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-[4.5rem] grid-cols-5 gap-1 border-t border-surface-border bg-surface/95 px-2 py-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Suspense fallback={<BrandLinksFallback mobile />}>
          <BrandLinks mobile />
        </Suspense>
      </nav>
    </div>
  );
}
