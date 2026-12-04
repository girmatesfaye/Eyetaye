import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export interface LegalSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

interface LegalPageProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  otherDocHref: string;
  otherDocLabel: string;
  sections: LegalSection[];
}

/** Shared layout for KlipET legal documents (Privacy Policy and Terms of Service). */
export function LegalPage({
  title,
  subtitle,
  lastUpdated,
  otherDocHref,
  otherDocLabel,
  sections,
}: LegalPageProps) {
  return (
    <main className="min-h-screen bg-surface text-copy">
      <div className="mx-auto max-w-4xl px-6 py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-copy-muted hover:text-copy transition-colors"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to KlipET
          </Link>
          <Link
            href={otherDocHref}
            className="text-sm font-medium text-brand hover:underline underline-offset-4"
          >
            {otherDocLabel}
          </Link>
        </div>

        <header className="mb-10">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-copy-muted">
            Last updated: {lastUpdated}
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-3 text-base text-copy-muted leading-relaxed">{subtitle}</p>
        </header>

        <nav
          aria-label="Table of contents"
          className="mb-12 rounded-xl border border-border bg-surface-elevated p-5"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-copy-muted">
            Contents
          </p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-sm text-copy-muted hover:text-brand transition-colors"
                >
                  {index + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-10">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-8 space-y-3 border-b border-border/60 pb-8 last:border-b-0"
            >
              <h2 className="text-xl font-semibold tracking-tight">
                {index + 1}. {section.title}
              </h2>
              <div className="space-y-3 text-sm leading-relaxed text-copy-muted [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_strong]:text-copy">
                {section.content}
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-copy-muted">
          <span>© {new Date().getFullYear()} KlipET. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-copy transition-colors">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-copy transition-colors">
              Privacy Policy
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}

