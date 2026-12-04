import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-base px-6 py-16 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-brand">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-copy-primary sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-copy-secondary">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/discover"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
        >
          Browse campaigns
        </Link>
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-surface-border bg-surface px-5 text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}

