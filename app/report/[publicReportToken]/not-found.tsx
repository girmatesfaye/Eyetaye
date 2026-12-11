import Link from "next/link";

export default function PublicReportNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-base px-4">
      <section className="w-full max-w-md rounded-2xl border border-surface-border bg-surface p-6 text-center">
        <span className="inline-flex h-7 items-center rounded-lg bg-brand px-2.5 text-xs font-extrabold tracking-tight text-on-brand">
          Eyetaye
        </span>
        <h1 className="mt-4 text-xl font-bold text-copy-primary">
          Campaign report not found
        </h1>
        <p className="mt-2 text-sm leading-6 text-copy-secondary">
          This report link is invalid or no longer available. Ask the campaign owner for an updated link.
        </p>
        <Link
          href="/discover"
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-surface-border bg-elevated px-4 text-sm font-semibold text-copy-primary hover:bg-subtle"
        >
          Go to Eyetaye
        </Link>
      </section>
    </main>
  );
}

