"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, LayoutDashboard, Megaphone, Menu, UserRound, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { cn } from "@/lib/utils";

const brandLinks = [
  { href: "/brand", label: "Overview", icon: LayoutDashboard },
  { href: "/brand/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/brand/account", label: "Account", icon: UserRound },
] as const;

export function BrandShell({ children, brandName }: { children: ReactNode; brandName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-base text-copy-primary">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-surface-border bg-surface px-4 py-6 md:flex">
        <Link href="/brand" className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-on-brand"><Building2 className="size-5" aria-hidden="true" /></span>
          <span className="min-w-0"><span className="block truncate text-lg font-bold">KlipET</span><span className="block truncate text-xs text-copy-muted">Brand workspace</span></span>
        </Link>
        <nav aria-label="Brand navigation" className="mt-10 space-y-1">
          {brandLinks.map(({ href, label, icon: Icon }) => {
            const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold",
                  isActive ? "bg-brand-dim text-brand" : "text-copy-secondary hover:bg-subtle hover:text-copy-primary",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />{label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-4">
          <ThemeToggle />
          <button type="button" onClick={logout} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-copy-muted hover:bg-subtle">
            <LogOut className="size-5" aria-hidden="true" />Log out
          </button>
          <div className="border-t border-surface-border pt-4"><p className="truncate text-sm font-semibold">{brandName}</p><p className="mt-1 text-xs text-copy-muted">Brand account</p></div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-surface-border bg-surface/95 px-4 backdrop-blur md:hidden">
        <Link href="/brand" className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-brand text-on-brand"><Building2 className="size-5" /></span><span className="font-bold">{brandName}</span></Link>
        <div className="flex items-center gap-2"><ThemeToggle /><Sheet><SheetTrigger asChild><Button variant="outline" size="icon" className="h-10 w-10" aria-label="Open brand menu"><Menu /></Button></SheetTrigger><SheetContent side="right" className="bg-surface text-copy-primary"><SheetHeader><SheetTitle>Brand workspace</SheetTitle></SheetHeader><nav aria-label="Brand navigation" className="space-y-1 px-4">{brandLinks.map(({ href, label, icon: Icon }) => { const isActive = href === "/brand" ? pathname === "/brand" : pathname.startsWith(href); return (<SheetClose asChild key={href}><Link href={href} className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold", isActive ? "bg-brand-dim text-brand" : "text-copy-secondary hover:bg-subtle")}><Icon className="size-5" />{label}</Link></SheetClose>); })}</nav><div className="mt-auto border-t border-surface-border p-4"><Button type="button" variant="ghost" onClick={logout} className="w-full justify-start"><LogOut className="size-5" />Log out</Button></div></SheetContent></Sheet></div>
      </header>

      <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 pb-10 pt-6 sm:px-6 md:ml-60 md:min-h-screen md:px-10 md:pt-10">{children}</main>
    </div>
  );
}
