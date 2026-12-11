"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, ChevronLeft, LayoutDashboard, Megaphone, Menu, UserRound, Users, LogOut, PanelLeft, Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { EyetayeIcon } from "@/components/brand/eyetaye-logo";
import { cn } from "@/lib/utils";

const brandLinks = [
  { href: "/brand", label: "Overview", icon: LayoutDashboard },
  { href: "/brand/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/brand/creators", label: "Creators", icon: Users },
  // Brand Credit wallet and manual bank refund tracking link.
  { href: "/brand/wallet", label: "Wallet", icon: Wallet },
  { href: "/brand/account", label: "Account", icon: UserRound },
] as const;

export function BrandShell({ children, brandName }: { children: ReactNode; brandName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/sign-in");
    router.refresh();
  }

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
        <Link href="/brand" className={cn("flex min-w-0 items-center gap-3 overflow-hidden", sidebarCollapsed && "justify-center")} aria-label={`${brandName} workspace`}>
          <EyetayeIcon className="size-10" />
          <span className={cn("min-w-0 max-w-40 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", sidebarCollapsed ? "max-w-0 opacity-0" : "max-w-40 opacity-100")}><span className="block truncate font-[var(--font-heading)] text-lg font-bold">EYETAYE</span><span className="block truncate text-xs text-copy-muted">Business workspace</span></span>
        </Link>
        <nav aria-label="Brand navigation" className="mt-6 space-y-1">
          {brandLinks.map(({ href, label, icon: Icon }) => {
            const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href);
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
                <Icon className="size-5 shrink-0" aria-hidden="true" /><span className={cn("max-w-40 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", sidebarCollapsed ? "max-w-0 opacity-0" : "max-w-40 opacity-100")}>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className={cn("mt-auto space-y-4", sidebarCollapsed && "flex flex-col items-center")}>
          <ThemeToggle />
          <button type="button" onClick={logout} title={sidebarCollapsed ? "Log out" : undefined} aria-label="Log out" className={cn("flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-semibold text-copy-muted transition-[background-color,padding] hover:bg-subtle", sidebarCollapsed && "w-11 justify-center px-0")}>
            <LogOut className="size-5 shrink-0" aria-hidden="true" /><span className={sidebarCollapsed ? "sr-only" : undefined}>Log out</span>
          </button>
          <div className={cn("w-full overflow-hidden border-t border-surface-border pt-4 transition-[opacity] duration-200", sidebarCollapsed && "h-0 border-0 p-0 opacity-0")}><p className="truncate text-sm font-semibold">{brandName}</p><p className="mt-1 text-xs text-copy-muted">Brand account</p></div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-surface-border bg-surface/95 px-4 backdrop-blur md:hidden">
        <Link href="/brand" className="flex min-w-0 items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-on-brand"><Building2 className="size-5" /></span><span className="truncate font-bold">{brandName}</span></Link>
        <div className="flex shrink-0 items-center gap-2"><ThemeToggle /><Sheet><SheetTrigger asChild><Button variant="outline" size="icon" className="h-10 w-10" aria-label="Open brand menu"><Menu /></Button></SheetTrigger><SheetContent side="right" className="bg-surface text-copy-primary"><SheetHeader><SheetTitle>Brand workspace</SheetTitle></SheetHeader><nav aria-label="Brand navigation" className="space-y-1 px-4">{brandLinks.map(({ href, label, icon: Icon }) => { const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href); return (<SheetClose asChild key={href}><Link href={href} className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold", isActive ? "bg-brand-dim text-brand" : "text-copy-secondary hover:bg-subtle")}><Icon className="size-5" />{label}</Link></SheetClose>); })}</nav><div className="mt-auto border-t border-surface-border p-4"><Button type="button" variant="ghost" onClick={logout} className="w-full justify-start"><LogOut className="size-5" />Log out</Button></div></SheetContent></Sheet></div>
      </header>

      <main className={cn("mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 pb-10 pt-6 transition-[margin] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-6 md:min-h-screen md:px-10 md:pt-10", sidebarCollapsed ? "md:ml-[4.5rem]" : "md:ml-60")}>{children}</main>
    </div>
  );
}
