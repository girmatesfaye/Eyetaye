// Public creator portfolio page showcasing verified views, settled campaigns, and linked handles without private PII.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ExternalLink, Film, ShieldCheck, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/prisma";

async function findPublicCreator(rawHandle: string) {
  const clean = decodeURIComponent(rawHandle).trim().replace(/^@/, "");
  if (!clean || clean.length > 100) return null;

  return prisma.user.findFirst({
    where: {
      role: "CREATOR",
      isBanned: false,
      OR: [
        { telegramUsername: { equals: clean, mode: "insensitive" } },
        { id: clean },
        { socialAccounts: { some: { isActive: true, handle: { equals: clean, mode: "insensitive" } } } },
        { socialAccounts: { some: { isActive: true, handle: { equals: `@${clean}`, mode: "insensitive" } } } },
      ],
    },
    select: {
      id: true,
      telegramUsername: true,
      createdAt: true,
      socialAccounts: {
        where: { isActive: true },
        select: { platform: true, handle: true },
      },
      submissions: {
        where: { status: "SETTLED" },
        orderBy: [{ finalViews: "desc" }, { settledAt: "desc" }],
        take: 12,
        select: {
          id: true,
          platform: true,
          postUrl: true,
          finalViews: true,
          campaign: { select: { id: true, title: true } },
        },
      },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const creator = await findPublicCreator(handle).catch(() => null);
  if (!creator) {
    return { title: "Creator Portfolio | KlipET" };
  }
  const display = creator.telegramUsername ? `@${creator.telegramUsername}` : creator.socialAccounts[0]?.handle ?? "Creator";
  const totalViews = creator.submissions.reduce((sum, s) => sum + (s.finalViews ?? 0), 0);
  return {
    title: `${display} — Verified Clipper | KlipET`,
    description: `${totalViews.toLocaleString("en-US")} verified views across ${creator.submissions.length} settled clips on KlipET.`,
  };
}

export default function PublicCreatorProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-8 text-sm text-copy-muted">Loading creator portfolio…</div>}>
      <CreatorPortfolioContent params={params} />
    </Suspense>
  );
}

async function CreatorPortfolioContent({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const creator = await findPublicCreator(handle);
  if (!creator) notFound();

  const displayHandle = creator.telegramUsername
    ? `@${creator.telegramUsername}`
    : creator.socialAccounts[0]?.handle ?? "Verified Creator";
  const totalViews = creator.submissions.reduce((sum, s) => sum + (s.finalViews ?? 0), 0);

  return (
    <div className="min-h-screen bg-base text-copy-primary">
      <header className="border-b border-surface-border bg-surface">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/discover" className="inline-flex items-center gap-2 text-sm font-bold text-copy-primary">
            <span className="inline-flex h-7 items-center rounded-lg bg-brand px-2.5 text-xs font-extrabold text-on-brand">KlipET</span>
            <span>Creator Portfolio</span>
          </Link>
          <Link href="/discover" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
            Browse campaigns <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-surface-border bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-dim px-3 py-1 text-xs font-bold text-brand">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Verified KlipET Creator
              </span>
              <h1 className="mt-3 text-2xl font-bold text-copy-primary sm:text-3xl">{displayHandle}</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              {creator.socialAccounts.map((acc, idx) => (
                <span key={idx} className="rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-secondary">
                  {acc.platform} · {acc.handle}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border-subtle pt-5">
            <div>
              <p className="flex items-center gap-1.5 text-xs text-copy-muted">
                <TrendingUp className="size-3.5 text-brand" aria-hidden="true" />
                Verified Views
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {totalViews.toLocaleString("en-ET")}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs text-copy-muted">
                <Film className="size-3.5 text-brand" aria-hidden="true" />
                Settled Clips
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {creator.submissions.length}
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-copy-primary">Top Settled Clips</h2>
          {creator.submissions.length === 0 ? (
            <p className="rounded-2xl border border-surface-border bg-surface p-6 text-sm text-copy-muted">
              No settled clips yet.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle rounded-2xl border border-surface-border bg-surface">
              {creator.submissions.map((clip) => (
                <li key={clip.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <Link href={`/campaigns/${clip.campaign.id}`} className="truncate text-sm font-semibold text-copy-primary hover:text-brand">
                      {clip.campaign.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-copy-muted">{clip.platform}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums text-copy-primary">
                      {(clip.finalViews ?? 0).toLocaleString("en-ET")} views
                    </span>
                    <a
                      href={clip.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open clip"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-surface-border text-copy-secondary hover:bg-subtle"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

