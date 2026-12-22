"use client";

import Link from "next/link";
import { ChevronLeft, Menu, PanelLeft, type LucideIcon } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { EyetaIcon } from "@/components/brand/eyetaye-logo";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "eyeta:sidebar-collapsed";

const SIDEBAR_EVENT = "eyeta:sidebar-collapsed-change";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function getSidebarSnapshot() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribeSidebar, getSidebarSnapshot, () => false);

  function toggle() {
    try {
      const next = !getSidebarSnapshot();
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
    } catch {
      // Ignore storage access errors
    }
  }

  return { collapsed, toggle };
}

export function SidebarTooltip({
  label,
  visible,
}: {
  label: string;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-lg border border-surface-border bg-elevated px-2.5 py-1.5 text-xs font-semibold text-copy-primary opacity-0 shadow-md transition-all duration-150 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none"
    >
      {label}
    </span>
  );
}

export function WorkspaceSidebar({
  collapsed,
  onToggle,
  brandHref,
  brandTitle = "eyeta",
  brandSubtitle,
  brandLogo,
  brandAriaLabel,
  children,
  footer,
}: {
  collapsed: boolean;
  onToggle: () => void;
  brandHref: string;
  brandTitle?: string;
  brandSubtitle?: string;
  brandLogo?: ReactNode;
  brandAriaLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-surface-border bg-surface/95 px-3 py-5 backdrop-blur-sm transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex",
        collapsed ? "w-[4.5rem]" : "w-60",
      )}
    >
      <div className="mb-4 flex justify-end pr-1.5">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="group grid size-9 shrink-0 place-items-center rounded-lg text-copy-muted transition-colors duration-150 hover:bg-subtle hover:text-copy-primary active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
        >
          <span
            className="relative grid size-5 place-items-center transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none"
            aria-hidden="true"
          >
            <PanelLeft className="size-5" />
            <ChevronLeft
              className={cn(
                "absolute right-0 size-3 bg-surface transition-transform duration-200 ease-out motion-reduce:transition-none",
                collapsed && "rotate-180",
              )}
            />
          </span>
        </button>
      </div>

      <Link
        href={brandHref}
        aria-label={brandAriaLabel ?? brandTitle}
        className="group flex min-w-0 items-center gap-3 rounded-xl py-1 pl-1 transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none"
      >
        {brandLogo ?? (
          <EyetaIcon className="size-10 shrink-0 transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none" />
        )}
        <span
          aria-hidden={collapsed}
          className={cn(
            "min-w-0 overflow-hidden whitespace-nowrap leading-tight transition-[max-width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            collapsed
              ? "pointer-events-none max-w-0 -translate-x-1 opacity-0"
              : "max-w-40 translate-x-0 opacity-100",
          )}
        >
          <span className="block truncate font-[var(--font-heading)] text-lg font-bold text-copy-primary">
            {brandTitle}
          </span>
          {brandSubtitle ? (
            <span className="block truncate text-xs text-copy-muted">{brandSubtitle}</span>
          ) : null}
        </span>
      </Link>

      <div className="mt-5 flex min-h-0 flex-1 flex-col">{children}</div>

      {footer ? (
        <div className="mt-auto space-y-3 border-t border-surface-border pt-4">
          {footer}
        </div>
      ) : null}
    </aside>
  );
}

export function WorkspaceSidebarLink({
  href,
  label,
  icon: Icon,
  active,
  collapsed = false,
  compact = false,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  collapsed?: boolean;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-label={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-xl pr-3 text-sm font-semibold transition-colors duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none",
        compact ? "h-10 pl-4" : "h-11 pl-3.5",
        active
          ? "bg-brand-dim text-brand shadow-[inset_0_0_0_1px_rgba(198,96,31,0.18)]"
          : "text-copy-secondary hover:bg-subtle/85 hover:text-copy-primary",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand transition-opacity duration-200 motion-reduce:transition-none",
          active && !collapsed ? "opacity-100" : "opacity-0",
        )}
      />
      <Icon
        className={cn(
          "shrink-0 transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transition-none",
          compact ? "size-4" : "size-5",
          active && "text-brand",
        )}
        aria-hidden="true"
      />
      <span
        aria-hidden={collapsed}
        className={cn(
          "min-w-0 overflow-hidden truncate whitespace-nowrap transition-[max-width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          collapsed
            ? "pointer-events-none max-w-0 -translate-x-1 opacity-0"
            : "max-w-40 translate-x-0 opacity-100 group-hover:translate-x-0.5",
        )}
      >
        {label}
      </span>
      <SidebarTooltip label={label} visible={collapsed} />
    </Link>
  );
}

export function WorkspaceMain({
  collapsed,
  className,
  children,
}: {
  collapsed: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main
      className={cn(
        "mx-auto min-h-[calc(100dvh-4rem)] w-full min-w-0 max-w-6xl overflow-x-clip px-4 pb-10 pt-6 transition-[margin-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-6 md:min-h-dvh md:w-auto md:px-10 md:pt-10",
        collapsed ? "md:ml-[4.5rem]" : "md:ml-60",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function WorkspaceMobileHeader({
  brandHref,
  brandTitle,
  brandAriaLabel,
  sheetTitle,
  menuAriaLabel = "Open menu",
  sheetContent,
  sheetFooter,
}: {
  brandHref: string;
  brandTitle: string;
  brandAriaLabel?: string;
  sheetTitle: string;
  menuAriaLabel?: string;
  sheetContent: ReactNode;
  sheetFooter?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-surface-border bg-surface/95 px-4 backdrop-blur md:hidden">
      <Link
        href={brandHref}
        aria-label={brandAriaLabel ?? brandTitle}
        className="group flex min-w-0 items-center gap-2.5 transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none"
      >
        <EyetaIcon className="size-9 shrink-0 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none" />
        <span className="truncate font-[var(--font-heading)] text-base font-bold text-copy-primary">
          {brandTitle}
        </span>
      </Link>
      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <Sheet>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-10 border-surface-border bg-surface transition-transform duration-150 active:scale-95"
              aria-label={menuAriaLabel}
              title={menuAriaLabel}
            >
              <Menu aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="flex flex-col bg-surface text-copy-primary">
            <SheetHeader className="border-b border-surface-border px-5 py-4">
              <SheetTitle className="text-left font-[var(--font-heading)]">{sheetTitle}</SheetTitle>
            </SheetHeader>
            <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 py-4">
              <div>{sheetContent}</div>
              {sheetFooter ? (
                <div className="mt-auto border-t border-surface-border pt-4">{sheetFooter}</div>
              ) : null}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

export function WorkspaceMobileActionHeader({
  brandHref,
  brandTitle,
  brandAriaLabel,
  actions,
}: {
  brandHref: string;
  brandTitle: string;
  brandAriaLabel?: string;
  actions: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-surface-border bg-surface/95 px-4 backdrop-blur md:hidden">
      <Link
        href={brandHref}
        aria-label={brandAriaLabel ?? brandTitle}
        className="group flex min-w-0 items-center gap-2.5 transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none"
      >
        <EyetaIcon className="size-9 shrink-0 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none" />
        <span className="truncate font-[var(--font-heading)] text-base font-bold text-copy-primary">
          {brandTitle}
        </span>
      </Link>
      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        {actions}
      </div>
    </header>
  );
}

export function WorkspaceBottomNavLink({
  href,
  label,
  icon: Icon,
  active,
  className,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition-all duration-200 ease-out active:scale-95 motion-reduce:transition-none",
        active
          ? "bg-brand-dim/70 text-brand"
          : "text-copy-secondary hover:bg-subtle/80 hover:text-copy-primary",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0 h-0.5 w-6 rounded-full bg-brand transition-all duration-200 ease-out motion-reduce:transition-none",
          active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
        )}
      />
      <Icon
        className={cn(
          "size-5 shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-110 motion-reduce:transition-none",
          active && "text-brand",
        )}
        aria-hidden="true"
      />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}
