"use client";

import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Building2,
  ClipboardCheck,
  FileStack,
  LayoutDashboard,
  Scale,
  Settings,
} from "lucide-react";
import type { ReactNode } from "react";
import { SheetClose } from "@/components/ui/sheet";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import {
  WorkspaceMain,
  WorkspaceMobileHeader,
  WorkspaceSidebar,
  WorkspaceSidebarLink,
  useSidebarCollapsed,
} from "@/components/layout/workspace-sidebar";
import { cn } from "@/lib/utils";

const adminLinks = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/campaigns", label: "Campaigns", icon: FileStack },
  { href: "/admin/brands", label: "Brands", icon: Building2 },
  { href: "/admin/moderation", label: "Moderation Queue", icon: ClipboardCheck },
  { href: "/admin/appeals", label: "Appeals", icon: Scale },
  { href: "/admin/reconciliation", label: "Reconciliation", icon: ArrowLeftRight },
  // Link to runtime system settings and feature toggles.
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebarCollapsed();

  return (
    <div className="min-h-dvh bg-base text-copy-primary">
      <WorkspaceMobileHeader
        brandHref="/admin"
        brandTitle="Admin workspace"
        brandAriaLabel="Eyetaye admin workspace"
        sheetTitle="Admin workspace"
        menuAriaLabel="Open admin menu"
        sheetContent={
          <nav aria-label="Admin navigation" className="space-y-1">
            {adminLinks.map(({ href, label, icon }) => {
              const isActive =
                href === "/admin"
                  ? pathname === href
                  : pathname === href || pathname.startsWith(`${href}/`);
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
          <SignOutButton className="h-11 w-full justify-start px-3 text-copy-muted hover:text-copy-primary" />
        }
      />

      <WorkspaceSidebar
        collapsed={collapsed}
        onToggle={toggle}
        brandHref="/admin"
        brandTitle="Eyetaye"
        brandSubtitle="Admin workspace"
        brandAriaLabel="Eyetaye admin workspace"
        footer={
          <>
            <div className="flex items-center gap-2">
              <ThemeToggle />
            </div>
            <SignOutButton
              iconOnly={collapsed}
              className={cn(
                "h-11 w-full justify-start rounded-xl px-3 text-copy-muted transition-all duration-150 hover:bg-subtle hover:text-copy-primary active:scale-[0.98]",
                collapsed && "mx-auto size-10 justify-center gap-0 px-0",
              )}
            />
          </>
        }
      >
        <nav aria-label="Admin navigation" className="space-y-1">
          {adminLinks.map(({ href, label, icon }) => {
            const isActive =
              href === "/admin"
                ? pathname === href
                : pathname === href || pathname.startsWith(`${href}/`);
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
