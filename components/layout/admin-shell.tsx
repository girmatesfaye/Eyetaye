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
import { Suspense, type ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import {
  WorkspaceBottomNavLink,
  WorkspaceMain,
  WorkspaceMobileActionHeader,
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

function AdminLinks({
  mobile = false,
  collapsed = false,
}: {
  mobile?: boolean;
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  if (mobile) {
    return adminLinks.map(({ href, label, icon }) => {
      const isActive =
        href === "/admin"
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);
      return (
        <WorkspaceBottomNavLink
          key={href}
          href={href}
          label={label}
          icon={icon}
          active={isActive}
          className="min-w-[4.5rem]"
        />
      );
    });
  }

  return adminLinks.map(({ href, label, icon }) => {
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
  });
}

function AdminLinksFallback({ mobile = false }: { mobile?: boolean }) {
  return (
    <div aria-hidden="true" className={mobile ? "contents" : "space-y-1"}>
      {adminLinks.map(({ label }) => (
        <span
          key={label}
          className={
            mobile ? "min-w-[4.5rem] h-11 rounded-xl bg-subtle/60" : "block h-11 rounded-xl bg-subtle/60"
          }
        />
      ))}
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { collapsed, toggle } = useSidebarCollapsed();

  return (
    <div className="min-h-dvh bg-base text-copy-primary">
      <WorkspaceMobileActionHeader
        brandHref="/admin"
        brandTitle="Admin workspace"
        brandAriaLabel="Eyetaye admin workspace"
        actions={
          <SignOutButton
            variant="outline"
            className="h-10 border-surface-border bg-surface px-3 text-xs"
          />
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
          <Suspense fallback={<AdminLinksFallback />}>
            <AdminLinks collapsed={collapsed} />
          </Suspense>
        </nav>
      </WorkspaceSidebar>

      <WorkspaceMain collapsed={collapsed} className="pb-24 md:pb-10">
        {children}
      </WorkspaceMain>

      <nav
        aria-label="Admin navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[4.5rem] items-center gap-1 overflow-x-auto border-t border-surface-border bg-surface/95 px-2 py-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Suspense fallback={<AdminLinksFallback mobile />}>
          <AdminLinks mobile />
        </Suspense>
      </nav>
    </div>
  );
}
