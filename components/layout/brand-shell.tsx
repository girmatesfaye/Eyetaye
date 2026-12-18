"use client";

import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Megaphone, UserRound, Users, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { SheetClose } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import {
  SidebarTooltip,
  WorkspaceMain,
  WorkspaceMobileHeader,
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

export function BrandShell({ children, brandName }: { children: ReactNode; brandName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { collapsed, toggle } = useSidebarCollapsed();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-base text-copy-primary">
      <WorkspaceMobileHeader
        brandHref="/brand"
        brandTitle={brandName}
        brandAriaLabel={`${brandName} workspace`}
        sheetTitle="Brand workspace"
        menuAriaLabel="Open brand menu"
        sheetContent={
          <nav aria-label="Brand navigation" className="space-y-1">
            {brandLinks.map(({ href, label, icon }) => {
              const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href);
              return (
                <SheetClose asChild key={href}>
                  <WorkspaceSidebarLink
                    href={href}
                    label={label}
                    icon={icon}
                    active={isActive}
                  />
                </SheetClose>
              );
            })}
          </nav>
        }
        sheetFooter={
          <div className="space-y-3">
            <div className="px-2">
              <p className="truncate text-sm font-semibold text-copy-primary">{brandName}</p>
              <p className="text-xs text-copy-muted">Brand account</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={logout}
              className="w-full justify-start gap-3 rounded-xl px-3 text-copy-muted transition-all duration-150 hover:bg-subtle hover:text-copy-primary active:scale-[0.98]"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Log out
            </Button>
          </div>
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
                "group relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-copy-muted transition-all duration-200 ease-out hover:bg-subtle hover:text-copy-primary active:scale-[0.98] motion-reduce:transition-none",
                collapsed && "w-11 justify-center px-0",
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
                    ? "w-0 overflow-hidden opacity-0"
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
          {brandLinks.map(({ href, label, icon }) => {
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
          })}
        </nav>
      </WorkspaceSidebar>

      <WorkspaceMain collapsed={collapsed}>{children}</WorkspaceMain>
    </div>
  );
}
