"use client";

import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Megaphone, UserRound, Users, Wallet } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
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

export function BrandShell({ children, brandName }: { children: ReactNode; brandName: string }) {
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
        brandTitle="Eyetaye"
        brandSubtitle="Business workspace"
        brandAriaLabel={`${brandName} workspace`}
        footer={
          <>
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              aria-label="Log out"
              className={cn(
                "group relative flex w-full items-center rounded-xl text-sm font-semibold text-copy-muted transition-all duration-200 ease-out hover:bg-subtle hover:text-copy-primary active:scale-[0.98] motion-reduce:transition-none",
                collapsed ? "mx-auto size-10 justify-center gap-0 px-0" : "min-h-11 gap-3 px-3",
              )}
            >
              <LogOut
                className="size-5 shrink-0 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none"
                aria-hidden="true"
              />
              <span
                className={cn(
                  "truncate whitespace-nowrap transition-all duration-200 ease-out motion-reduce:transition-none",
                  collapsed
                    ? "sr-only"
                    : "opacity-100 group-hover:translate-x-0.5",
                )}
              >
                Log out
              </span>
              <SidebarTooltip label="Log out" visible={collapsed} />
            </button>
            <div
              className={cn(
                "w-full overflow-hidden border-t border-surface-border pt-3 transition-[opacity,height] duration-200 motion-reduce:transition-none",
                collapsed && "h-0 border-0 p-0 opacity-0",
              )}
            >
              <p className="truncate text-sm font-semibold">{brandName}</p>
              <p className="mt-0.5 text-xs text-copy-muted">Brand account</p>
            </div>
          </>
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
